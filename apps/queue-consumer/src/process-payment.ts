// apps/queue-consumer/src/process-payment.ts
// Asynchronous payment fulfillment worker: idempotency, subscription activation, audit log & cache eviction.

import type { SupabaseClient } from "@supabase/supabase-js";
import { fulfillProSubscription, type Database } from "@AutoDM/db";
import type { PaymentQueueMessage } from "@AutoDM/shared";
import { createLogger } from "@AutoDM/shared";
import type { Job } from "bullmq";
import type IORedis from "ioredis";

const log = createLogger("Queue.Payment");

// H2: Rs.1 rounding leeway when comparing paid vs ordered amounts.
const CASHFREE_AMOUNT_TOLERANCE = 1;

interface CashfreeOrderCheck {
  orderAmount: number;
  orderStatus: string;
  customerId?: string;
}

/**
 * Authoritative re-verification of a Cashfree order (H2 underpayment defense).
 * The webhook amount is only a claim — the order record created by create-order
 * (which already carries the live plan_configs price) is the source of truth.
 * Returns null when creds are absent (dev/test without Cashfree configured).
 */
async function fetchCashfreeOrderForVerification(orderId: string): Promise<CashfreeOrderCheck | null> {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  if (!appId || !secretKey) return null;

  const isProduction = process.env.CASHFREE_ENV?.toUpperCase() === "PRODUCTION";
  const baseUrl = isProduction ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
  const apiVersion = process.env.CASHFREE_API_VERSION || "2023-08-01";

  const res = await fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}`, {
    method: "GET",
    headers: { "x-client-id": appId, "x-client-secret": secretKey, "x-api-version": apiVersion },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Cashfree order verification fetch failed (${res.status})`);
  const data = (await res.json()) as {
    order_amount?: number | string;
    order_status?: string;
    customer_details?: { customer_id?: string };
  };
  return {
    orderAmount: Number(data.order_amount) || 0,
    orderStatus: String(data.order_status || ""),
    customerId: data.customer_details?.customer_id,
  };
}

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

  // Billing cycle from server-generated orderId `cf_{plan}_{yr|mo}_...` (see create-order) or rawPayload.billing_cycle.
  const rawBillingCycle = (rawPayload as Record<string, unknown> | undefined)?.billing_cycle;
  const isYearly = orderId.includes("_yr_") || rawBillingCycle === "yearly";

  // H2: re-verify against Cashfree before fulfilling — never trust webhook-claimed money.
  // The Cashfree order amount already carries the live plan_configs price (set at
  // order creation), so admin price edits apply to new orders with no extra sync.
  let verifiedAmount = amount;
  if ((provider || "cashfree") === "cashfree") {
    const hasCreds = Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
    if (!hasCreds && process.env.NODE_ENV === "production") {
      // Fail closed: without creds we cannot verify, so retry instead of fulfilling blind.
      throw new Error("Cashfree credentials missing — cannot verify payment (retrying)");
    }
    if (hasCreds) {
      let order: CashfreeOrderCheck | null;
      try {
        order = await fetchCashfreeOrderForVerification(orderId);
      } catch (err) {
        log.warn("Cashfree verification fetch failed — retrying", { orderId, err });
        throw err;
      }
      const verified = order !== null &&
        order.orderStatus === "PAID" &&
        (!order.customerId || order.customerId === userId) &&
        order.orderAmount > 0 &&
        amount >= order.orderAmount - CASHFREE_AMOUNT_TOLERANCE;
      if (!verified) {
        log.warn("Cashfree payment failed verification — skipping activation", {
          orderId, paymentId, userId,
          status: order?.orderStatus, orderAmount: order?.orderAmount, claimedAmount: amount,
        });
        await supabase.from("payment_transactions").insert({
          user_id: userId,
          provider: provider || "cashfree",
          payment_id: paymentId,
          order_id: orderId,
          amount,
          currency,
          status: "failed",
          payment_method: paymentMethod ?? null,
          created_at: new Date().toISOString(),
        } as never);
        return { status: "rejected_unverified", userId, orderId, paymentId };
      }
      // Fulfill with the authoritative order amount, not the webhook claim.
      if (order) verifiedAmount = order.orderAmount;
    }
  }

  // Delegate core database idempotency, subscription activation & transaction logging
  const fulfillment = await fulfillProSubscription({
    supabase,
    userId,
    orderId,
    paymentId,
    provider: provider || "cashfree",
    amount: verifiedAmount,
    currency,
    paymentTime,
    isYearly,
    paymentMethod,
    rawPayload,
  });

  if (fulfillment.alreadyFulfilled) {
    log.info("Payment event already processed — skipping duplicate fulfillment", {
      paymentId,
    });
    return { status: "already_processed" };
  }

  // Evict cached user subscription metadata in Redis (only keys actually written
  // by the send pipeline — see process-message.ts `cache:subscription:*`).
  await redis.del(`cache:subscription:${userId}`).catch(() => {});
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
