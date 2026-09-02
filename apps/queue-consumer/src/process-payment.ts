// apps/queue-consumer/src/process-payment.ts
// Asynchronous payment fulfillment worker: idempotency, subscription activation, audit log & cache eviction.

import type { SupabaseClient } from "@supabase/supabase-js";
import { fulfillProSubscription, type Database } from "@AutoDM/db";
import type { PaymentQueueMessage } from "@AutoDM/shared";
import { createLogger } from "@AutoDM/shared";
import type { Job } from "bullmq";
import type IORedis from "ioredis";

const log = createLogger("Queue.Payment");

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

  // Calculate whether billing cycle is yearly
  const isYearly =
    (currency === "INR" && amount >= 5000) ||
    (currency === "USD" && amount >= 50) ||
    orderId.includes("_yr_") ||
    ((rawPayload as Record<string, unknown>)?.billing_cycle === "yearly");

  // Delegate core database idempotency, subscription activation & transaction logging
  const fulfillment = await fulfillProSubscription({
    supabase,
    userId,
    orderId,
    paymentId,
    provider: provider || "cashfree",
    amount,
    currency,
    paymentTime,
    isYearly,
  });

  if (fulfillment.alreadyFulfilled) {
    log.info("Payment event already processed — skipping duplicate fulfillment", {
      paymentId,
    });
    return { status: "already_processed" };
  }

  // Evict cached user subscription metadata in Redis
  await Promise.all([
    redis.del(`cache:subscription:${userId}`).catch(() => {}),
    redis.del(`sub:user:${userId}`).catch(() => {}),
    redis.del(`user:${userId}:plan`).catch(() => {}),
  ]);
  log.info("Evicted Redis subscription cache for user", { userId });

  log.info("Successfully fulfilled Pro subscription", {
    userId,
    orderId,
    paymentId,
    durationDays: fulfillment.durationDays,
    renewsAt: fulfillment.renewsAt,
  });

  return {
    status: "fulfilled",
    userId,
    orderId,
    paymentId,
    renewsAt: fulfillment.renewsAt,
    durationDays: fulfillment.durationDays,
  };
}
