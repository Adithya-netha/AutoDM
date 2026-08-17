import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import {
  SendQueueMessage,
  getEffectivePlan,
  createInstagramClient,
} from "@AutoDM/shared";
import { createThrottles } from "./throttle";
import { Job, DelayedError } from "bullmq";

export async function processMessage(
  job: Job<SendQueueMessage>,
  env: any,
  supabase: ReturnType<typeof createClient<Database>>,
  throttles: ReturnType<typeof createThrottles>,
  redis: any
): Promise<void> {

  const payload = job.data;

  // 1. Idempotency check (No longer using message_log for successes)
  // Meta's API handles idempotency natively ("already has a reply"). 
  // We still check message_log just in case a failure was manually logged, but success idempotency is on Meta now.
  const { data: existingLog } = await supabase
    .from("message_log")
    .select("id")
    .eq("comment_id", payload.comment_id)
    .maybeSingle();

  if (existingLog) {
    console.log(`[Queue] Message for comment ${payload.comment_id} already exists in failure log. Acking.`);
    return; // BullMQ acks by successful return
  }

  // 2. Load campaign
  const { data: campaign } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", payload.campaign_id)
    .maybeSingle();

  if (!campaign || campaign.status !== "active") {
    console.log(`[Queue] Campaign missing or paused for comment ${payload.comment_id}.`);
    await logFailed(supabase, payload, "campaign_paused_or_missing", env, campaign?.user_id);
    return;
  }

  // 3. Load IG Account
  const { data: igAccount } = await supabase
    .from("instagram_accounts")
    .select("*")
    .eq("id", campaign.ig_account_id)
    .maybeSingle();

  if (!igAccount || igAccount.connection_status === "needs_reconnect") {
    console.log(`[Queue] IG account disconnected for campaign ${campaign.id}.`);
    await logFailed(supabase, payload, "ig_needs_reconnect", env, campaign.user_id);
    return;
  }

  // 4. Enforce monthly free cap
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("plan, status, dms_sent_this_month")
    .eq("user_id", campaign.user_id)
    .maybeSingle();

  const plan = getEffectivePlan(subscription);

  if (plan.id === "free") {
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const monthKey = `${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;

    // Read from DB (previously synced) + Redis (unsynced)
    const dbCount = subscription?.dms_sent_this_month || 0;
    const redisCountStr = await redis.get(`stats:user_month_dms:${campaign.user_id}:${monthKey}`);
    const redisCount = redisCountStr ? parseInt(redisCountStr, 10) : 0;
    const totalCount = dbCount + redisCount;

    if (totalCount >= plan.maxSendsPerMonth) {
      console.log(`[Queue] Free cap exceeded for user ${campaign.user_id}.`);
      await logRateLimited(supabase, payload, "free_tier_monthly_cap", env, campaign.user_id);
      return;
    }
  }

  // 5. Redis rate limits
  const commenterCheck = await throttles.checkCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
  if (!commenterCheck.success) {
    console.log(`[Queue] Commenter limit hit for ${payload.recipient_ig_scoped_id}. Dropping request (0 DB writes).`);
    return; // Dropped instantly in RAM — 0 DB writes!
  }

  const accountCheck = await throttles.checkAccountLimit(igAccount.id);
  if (!accountCheck.success) {
    console.log(`[Queue] Account limit hit for ${igAccount.id}. Pausing 1 minute.`);
    if (job.attemptsMade >= 30) {
      await logRateLimited(supabase, payload, "account_limit_exceeded", env, campaign.user_id);
      return;
    }
    await job.moveToDelayed(Date.now() + 60000, job.token!); // Re-check every 60s
    throw new DelayedError();
  }

  // 6. Send message
  const igClient = createInstagramClient({
    META_APP_ID: env.META_APP_ID,
    META_APP_SECRET: env.META_APP_SECRET,
    INSTAGRAM_API_VERSION: env.INSTAGRAM_API_VERSION,
  });

  const replyText = campaign.reply_link
    ? `${campaign.reply_message}\n${campaign.reply_link}`
    : campaign.reply_message;

  const result = await igClient.sendPrivateReply({
    accessToken: igAccount.access_token,
    commentId: payload.comment_id,
    message: replyText,
  });

  if (result.ok) {
    // 7. Success (Zero DB writes!)
    // Increment Campaign Total
    await redis.incr(`stats:campaign_dms:${campaign.id}`);
    
    // Increment User Monthly Total
    const startOfMonth = new Date();
    startOfMonth.setUTCDate(1);
    startOfMonth.setUTCHours(0, 0, 0, 0);
    const monthKey = `${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;
    await redis.incr(`stats:user_month_dms:${campaign.user_id}:${monthKey}`);

    console.log(`[Queue] Message sent for comment ${payload.comment_id}. Updated Redis counters.`);
    return;
  } else {
    // 8. Error handling
    
    // 8a. Dynamic Meta Headers (Application & Page limits)
    if (result.code === "APP_LIMIT_90" || result.code === 4) {
       const backoff = Math.pow(2, job.attemptsMade) * 60000 * 2; // 2m, 4m, 8m, 16m
       console.error(`[Queue] CRITICAL: Global App Quota reached! Delaying job by ${backoff/60000}m.`);
       await job.moveToDelayed(Date.now() + backoff, job.token!);
       throw new DelayedError();
    }

    if (result.code === "PAGE_LIMIT_90" || result.code === 32 || result.code === 613) {
       const backoff = Math.pow(2, job.attemptsMade) * 60000; // 1m, 2m, 4m, 8m
       console.error(`[Queue] Page Rate Limit hit for campaign ${campaign.id}. Delaying job by ${backoff/60000}m.`);
       await job.moveToDelayed(Date.now() + backoff, job.token!);
       throw new DelayedError();
    }

    const isHardError = result.code === 190 || result.error?.toLowerCase().includes("permission") || result.error?.toLowerCase().includes("token");
    
    if (isHardError) {
      console.error(`[Queue] Hard Meta error for comment ${payload.comment_id}:`, result.error);
      await supabase
        .from("instagram_accounts")
        .update({ connection_status: "needs_reconnect" })
        .eq("id", igAccount.id);
      
      await logFailed(supabase, payload, "meta_hard_error", env, campaign.user_id);
      return;
    } else {
      console.error(`[Queue] Soft Meta error for comment ${payload.comment_id}:`, result.error);
      if (job.attemptsMade >= 5) {
         await logFailed(supabase, payload, "meta_soft_error_exhausted", env, campaign.user_id);
         return;
      }
      await job.moveToDelayed(Date.now() + 60000, job.token!);
      throw new DelayedError();
    }
  }
}

async function logFailed(supabase: any, payload: SendQueueMessage, reason: string, env: any, userId?: string) {
  try {
    if (!userId) {
      console.warn(`[Queue] Cannot log failed message for comment ${payload.comment_id} without userId (likely missing campaign).`);
      return;
    }
    await supabase.from("message_log").insert({
      campaign_id: payload.campaign_id,
      user_id: userId,
      comment_id: payload.comment_id,
      recipient_ig_scoped_id: payload.recipient_ig_scoped_id,
      status: "failed",
      meta_error: reason,
    });
  } catch (err) {
    console.error("[Queue] Failed to write failed log", err);
  }
}

async function logRateLimited(supabase: any, payload: SendQueueMessage, reason: string, env: any, userId: string) {
  try {
    await supabase.from("message_log").insert({
      campaign_id: payload.campaign_id,
      user_id: userId,
      comment_id: payload.comment_id,
      recipient_ig_scoped_id: payload.recipient_ig_scoped_id,
      status: "rate_limited",
      meta_error: reason,
    });
  } catch (err) {
    console.error("[Queue] Failed to write rate_limited log", err);
  }
}
