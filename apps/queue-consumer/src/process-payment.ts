// apps/queue-consumer/src/process-payment.ts
// Asynchronous payment fulfillment worker: idempotency, subscription activation, audit log & cache eviction.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import type { PaymentQueueMessage } from "@AutoDM/shared";
import { createLogger } from "@AutoDM/shared";
import type { Job } from "bullmq";
import type IORedis from "ioredis";

const log = createLogger("Queue.Payment");

/** 30 days duration in milliseconds for Pro subscription access */
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function processPayment(
  job: Job<PaymentQueueMessage>,
  supabase: SupabaseClient<Database>,
  redis: IORedis
) {
  const {
    provider,
    orderId,
    paymentId,
    amount,
    currency,
    userId,
    paymentMethod,
    paymentTime,
    rawPayload,
  } = job.data;

  log.info("Processing payment fulfillment job", {
    jobId: job.id,
    provider,
    orderId,
    paymentId,
    userId,
    amount,
    currency,
  });

  if (!userId || !paymentId || !orderId) {
    log.error("Missing required payment job fields", { jobData: job.data });
    throw new Error("Missing required payment job fields (userId, paymentId, or orderId)");
  }

  // 1. Check Idempotency via webhook_events table
  const { data: existingEvent, error: eventCheckError } = await supabase
    .from("webhook_events")
    .select("id, processed_at")
    .eq("external_id", paymentId)
    .maybeSingle();

  if (eventCheckError) {
    log.error("Failed to check webhook_events idempotency", { err: eventCheckError });
    throw new Error(`DB error checking idempotency: ${eventCheckError.message}`);
  }

  if (existingEvent) {
    log.info("Payment event already processed — skipping duplicate fulfillment", {
      paymentId,
      processedAt: existingEvent.processed_at,
    });
    return { status: "already_processed" };
  }

  // 2. Record webhook event for strict deduplication
  const { error: eventInsertError } = await supabase
    .from("webhook_events")
    .insert({
      external_id: paymentId,
      source: provider || "cashfree",
      received_at: new Date().toISOString(),
      processed_at: new Date().toISOString(),
    });

  if (eventInsertError) {
    if (eventInsertError.code === "23505" || eventInsertError.message?.includes("duplicate") || eventInsertError.message?.includes("unique")) {
      log.info("Payment event already recorded by concurrent worker — skipping duplicate fulfillment", { paymentId });
      return { status: "already_processed" };
    }
    log.error("Failed to record webhook event", { err: eventInsertError });
    // Continue processing so user gets their subscription, but log the error
  }

  // 3. Calculate renews_at (30 days from payment timestamp)
  const baseTime = paymentTime ? new Date(paymentTime).getTime() : Date.now();
  const renewsAt = new Date(baseTime + THIRTY_DAYS_MS).toISOString();

  // 4. Update / Upsert user's subscription record to 'pro' & 'active'
  const { error: subUpdateError } = await supabase
    .from("subscriptions")
    .upsert(
      {
        user_id: userId,
        plan: "pro",
        status: "active",
        payment_provider: provider || "cashfree",
        provider_order_id: orderId,
        provider_payment_id: paymentId,
        renews_at: renewsAt,
        last_payment_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

  if (subUpdateError) {
    log.error("Failed to activate user pro subscription in DB", { err: subUpdateError, userId });
    throw new Error(`DB error activating subscription: ${subUpdateError.message}`);
  }

  // 5. Insert audit receipt into payment_transactions
  const { error: txError } = await supabase
    .from("payment_transactions")
    .insert({
      user_id: userId,
      provider: provider || "cashfree",
      order_id: orderId,
      payment_id: paymentId,
      amount,
      currency: currency || "INR",
      status: "success",
      payment_method: paymentMethod || "upi",
      raw_payload: (rawPayload as any) || null,
      created_at: new Date().toISOString(),
    });

  if (txError) {
    log.warn("Failed to insert payment_transactions audit record", { err: txError, orderId });
  }

  // 6. Evict Redis user subscription caches for instantaneous access across workers & dashboard
  try {
    await redis.del(`cache:subscription:${userId}`);
    await redis.del(`sub:user:${userId}`);
    await redis.del(`user:${userId}:plan`);
    log.info("Evicted Redis subscription cache for user", { userId });
  } catch (cacheErr: any) {
    log.warn("Failed to evict Redis cache for user", { err: cacheErr.message });
  }

  log.info("Successfully fulfilled Pro subscription", {
    userId,
    orderId,
    paymentId,
    renewsAt,
  });

  return {
    status: "fulfilled",
    userId,
    plan: "pro",
    renewsAt,
  };
}
