// packages/db/src/fulfillment.ts
// Shared subscription payment fulfillment logic for AutoDM.
// Consumed by both:
//   1. apps/queue-consumer (asynchronous BullMQ payment worker)
//   2. apps/web (synchronous dashboard return fallback)

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types.js";

export interface FulfillSubscriptionParams {
  supabase: SupabaseClient<Database>;
  userId: string;
  orderId: string;
  paymentId: string;
  plan?: "pro" | "max";
  provider?: string;
  amount?: number;
  currency?: string;
  paymentTime?: string;
  isYearly?: boolean;
  paymentMethod?: string;
  rawPayload?: unknown;
}

export interface FulfillmentResult {
  alreadyFulfilled: boolean;
  renewsAt: string;
  durationDays: number;
}

/**
 * Fulfills a successful payment by idempotently upgrading the user to Pro.
 * Guarantees additive renewal: existing active days are preserved and extended.
 */
export async function fulfillProSubscription(
  params: FulfillSubscriptionParams
): Promise<FulfillmentResult> {
  const {
    supabase,
    userId,
    orderId,
    paymentId,
    provider = "cashfree",
    amount = 0,
    currency = "INR",
    paymentTime,
    isYearly = false,
  } = params;

  // 1. Idempotency check: has this payment already been processed?
  // Scoped by (source, external_id) — the DB unique key — so a Cashfree
  // `pay_X` can never collide with a Dodo `pay_X`.
  const { data: existingEvent } = await supabase
    .from("webhook_events")
    .select("id, processed_at")
    .eq("source", provider)
    .eq("external_id", paymentId)
    .maybeSingle();

  if (existingEvent?.processed_at) {
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("renews_at")
      .eq("user_id", userId)
      .maybeSingle();

    return {
      alreadyFulfilled: true,
      renewsAt: sub?.renews_at || new Date().toISOString(),
      durationDays: isYearly ? 365 : 30,
    };
  }

  // 2. Record webhook event (handles race conditions with concurrent requests)
  const { error: eventInsertError } = await supabase
    .from("webhook_events")
    .insert({
      external_id: paymentId,
      source: provider,
      received_at: new Date().toISOString(),
      processed_at: new Date().toISOString(),
    });

  if (eventInsertError) {
    if (eventInsertError.code === "23505") {
      // Unique violation: a concurrent worker just recorded this payment
      const { data: sub } = await supabase
        .from("subscriptions")
        .select("renews_at")
        .eq("user_id", userId)
        .maybeSingle();

      return {
        alreadyFulfilled: true,
        renewsAt: sub?.renews_at || new Date().toISOString(),
        durationDays: isYearly ? 365 : 30,
      };
    }

    throw new Error(`Failed to record webhook event ledger: ${eventInsertError.message}`);
  }

  // 3. Fetch existing subscription to support additive early renewals
  const { data: currentSub } = await supabase
    .from("subscriptions")
    .select("renews_at, status")
    .eq("user_id", userId)
    .maybeSingle();

  const durationDays = isYearly ? 365 : 30;
  const now = Date.now();
  const existingRenewsAt = currentSub?.renews_at ? new Date(currentSub.renews_at).getTime() : 0;
  const isCurrentlyActive = currentSub?.status === "active" && existingRenewsAt > now;

  // Additively extend if user already has an active, unexpired subscription.
  // paymentTime comes from the provider webhook — clamp it to [now-24h, now+5m]
  // so a forged/backdated event_time can't shift renews_at arbitrarily.
  let claimedTime = paymentTime ? new Date(paymentTime).getTime() : now;
  if (!Number.isFinite(claimedTime)) claimedTime = now;
  claimedTime = Math.min(Math.max(claimedTime, now - 24 * 60 * 60 * 1000), now + 5 * 60 * 1000);
  const baseTime = isCurrentlyActive ? existingRenewsAt : claimedTime;
  const renewsAt = new Date(baseTime + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const resolvedPlan = params.plan || (orderId.includes("_max_") ? "max" : "pro");

  // 4. Update / Upsert user's subscription record to active paid plan ('pro' or 'max')
  const { error: subUpdateError } = await supabase
    .from("subscriptions")
    .upsert(
      {
        user_id: userId,
        plan: resolvedPlan,
        status: "active",
        payment_provider: provider,
        provider_order_id: orderId,
        provider_payment_id: paymentId,
        renews_at: renewsAt,
        last_payment_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

  if (subUpdateError) {
    throw new Error(`DB error activating subscription: ${subUpdateError.message}`);
  }

  // 5. Record transaction receipt for accounting audit trail
  // payment_transactions has no UNIQUE(order_id/payment_id) — treat 23505 as
  // benign (concurrent duplicate), anything else surfaces loudly.
  const { error: txError } = await supabase.from("payment_transactions").insert({
    user_id: userId,
    provider,
    payment_id: paymentId,
    order_id: orderId,
    amount,
    currency,
    status: "success",
    // Columns exist in 20260901000000_multi_provider_payments migration.
    payment_method: (params as { paymentMethod?: string }).paymentMethod ?? null,
    raw_payload: (params as { rawPayload?: unknown }).rawPayload ?? null,
    created_at: new Date().toISOString(),
  } as never);

  if (txError && txError.code !== "23505") {
    // Unique violation on tx is non-fatal; any other error should be surfaced
    throw new Error(`DB error inserting transaction: ${txError.message}`);
  }

  return {
    alreadyFulfilled: false,
    renewsAt,
    durationDays,
  };
}
