/* eslint-disable @typescript-eslint/no-explicit-any */
import type { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import {
  type SendQueueMessage,
  getEffectivePlan,
  createInstagramClient,
  type InstagramClient,
} from "@AutoDM/shared";
import type { createThrottles } from "./throttle";
import { type Job, DelayedError } from "bullmq";
import type Redis from "ioredis";

// Module-level singleton Instagram client
let cachedIgClient: InstagramClient | null = null;
function getIgClient(env: any): InstagramClient {
  if (!cachedIgClient) {
    cachedIgClient = createInstagramClient({
      META_APP_ID: env.META_APP_ID,
      META_APP_SECRET: env.META_APP_SECRET,
      INSTAGRAM_API_VERSION: env.INSTAGRAM_API_VERSION || "v26.0",
    });
  }
  return cachedIgClient;
}

export async function invalidateCampaignCache(redis: Redis, campaignId: string, mediaId?: string): Promise<void> {
  const keys = [`cache:campaign_by_id:${campaignId}`];
  if (mediaId) {
    keys.push(`cache:campaigns:${mediaId}`);
  }
  await redis.del(...keys).catch(() => {});
}

export async function invalidateAccountCache(redis: Redis, igAccountId: string): Promise<void> {
  await redis.del(`cache:ig_account:${igAccountId}`).catch(() => {});
}

export async function invalidateSubscriptionCache(redis: Redis, userId: string): Promise<void> {
  await redis.del(`cache:subscription:${userId}`).catch(() => {});
}

export async function processMessage(
  job: Job<SendQueueMessage>,
  env: any,
  supabase: ReturnType<typeof createClient<Database>>,
  throttles: ReturnType<typeof createThrottles>,
  redis: Redis
): Promise<void> {
  const payload = job.data;

  // 1. Load campaign via Cache-Aside (TTL 300s)
  const campaignCacheKey = `cache:campaign_by_id:${payload.campaign_id}`;
  let campaign: any = null;
  const cachedCampaign = await redis.get(campaignCacheKey);

  if (cachedCampaign) {
    try {
      campaign = JSON.parse(cachedCampaign);
    } catch {
      campaign = null;
    }
  }

  if (!campaign) {
    const { data: dbCampaign, error: campaignErr } = await supabase
      .from("campaigns")
      .select("*")
      .eq("id", payload.campaign_id)
      .maybeSingle();

    if (campaignErr || !dbCampaign) {
      console.log(`[Queue] Campaign missing for comment ${payload.comment_id}.`);
      await logFailed(supabase, payload, "campaign_missing", env);
      return;
    }

    campaign = dbCampaign;
    await redis.set(campaignCacheKey, JSON.stringify(campaign), "EX", 300);
  }

  if (campaign.status !== "active") {
    console.log(`[Queue] Campaign paused for comment ${payload.comment_id}.`);
    return; // BullMQ acks
  }

  // 2. Load IG Account metadata via Cache-Aside (TTL 300s - NEVER store access token in cache!)
  const accountCacheKey = `cache:ig_account:${campaign.ig_account_id}`;
  let igAccountMeta: any = null;
  const cachedAccount = await redis.get(accountCacheKey);

  if (cachedAccount) {
    try {
      igAccountMeta = JSON.parse(cachedAccount);
    } catch {
      igAccountMeta = null;
    }
  }

  if (!igAccountMeta) {
    const { data: dbAccount, error: accErr } = await supabase
      .from("instagram_accounts")
      .select("id, user_id, ig_business_account_id, connection_status, token_expires_at")
      .eq("id", campaign.ig_account_id)
      .maybeSingle();

    if (accErr || !dbAccount) {
      console.log(`[Queue] IG account missing for campaign ${campaign.id}.`);
      await logFailed(supabase, payload, "ig_account_missing", env, campaign.user_id);
      return;
    }

    igAccountMeta = dbAccount;
    await redis.set(accountCacheKey, JSON.stringify(igAccountMeta), "EX", 300);
  }

  if (igAccountMeta.connection_status === "needs_reconnect" || igAccountMeta.connection_status === "expired") {
    console.log(`[Queue] IG account disconnected for campaign ${campaign.id}.`);
    await logFailed(supabase, payload, "ig_needs_reconnect", env, campaign.user_id);
    return;
  }

  // 3. Load Subscription via Cache-Aside (TTL 300s)
  const subCacheKey = `cache:subscription:${campaign.user_id}`;
  let subscription: any = null;
  const cachedSub = await redis.get(subCacheKey);

  if (cachedSub) {
    try {
      subscription = JSON.parse(cachedSub);
    } catch {
      subscription = null;
    }
  }

  if (!subscription) {
    const { data: dbSub } = await supabase
      .from("subscriptions")
      .select("plan, status, dms_sent_this_month")
      .eq("user_id", campaign.user_id)
      .maybeSingle();

    subscription = dbSub || { plan: "free", status: "inactive", dms_sent_this_month: 0 };
    await redis.set(subCacheKey, JSON.stringify(subscription), "EX", 300);
  }

  const plan = getEffectivePlan(subscription);
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);
  const monthKey = `stats:user_month_dms:${campaign.user_id}:${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;
  let preIncremented = false;

  // 4. Enforce monthly free cap with ATOMIC PRE-INCREMENT before Meta send
  if (plan.id === "free") {
    const currentCount = await redis.incr(monthKey);
    preIncremented = true;
    // Set 35-day expiry on first touch
    await redis.expire(monthKey, 86400 * 35, "NX");

    if (currentCount > plan.maxSendsPerMonth) {
      console.log(`[Queue] Free monthly cap exceeded for user ${campaign.user_id}.`);
      await redis.decr(monthKey);
      preIncremented = false;
      await logRateLimited(supabase, payload, "free_tier_monthly_cap", env, campaign.user_id);
      return;
    }
  }

  // 5. Redis rate limits
  const commenterCheck = await throttles.checkCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
  if (!commenterCheck.success) {
    console.log(`[Queue] Commenter limit hit for ${payload.recipient_ig_scoped_id}. Dropping.`);
    if (preIncremented) await redis.decr(monthKey);
    return;
  }

  const accountCheck = await throttles.checkAccountLimit(igAccountMeta.id);
  if (!accountCheck.success) {
    const retryDelay = accountCheck.retryDelayMs || 60000;
    console.log(`[Queue] Account hourly limit hit for ${igAccountMeta.id}. Delaying job by ${Math.round(retryDelay / 1000)}s.`);
    if (preIncremented) await redis.decr(monthKey);

    if (job.attemptsMade >= 30) {
      await logRateLimited(supabase, payload, "account_limit_exceeded", env, campaign.user_id);
      return;
    }
    await job.moveToDelayed(Date.now() + retryDelay, job.token!);
    throw new DelayedError();
  }

  // 6. Fetch access token securely (Phase 2 token isolation compatible)
  let accessToken: string | null = null;
  // Try instagram_tokens first, fallback to instagram_accounts
  const { data: tokenRow } = await (supabase as any)
    .from("instagram_tokens")
    .select("access_token")
    .eq("account_id", igAccountMeta.id)
    .maybeSingle();

  if (tokenRow?.access_token) {
    accessToken = tokenRow.access_token;
  } else {
    const { data: directAcc } = await (supabase as any)
      .from("instagram_accounts")
      .select("access_token")
      .eq("id", igAccountMeta.id)
      .maybeSingle();
    accessToken = directAcc?.access_token || null;
  }

  if (!accessToken) {
    console.error(`[Queue] Missing access token for account ${igAccountMeta.id}.`);
    if (preIncremented) await redis.decr(monthKey);
    await logFailed(supabase, payload, "missing_access_token", env, campaign.user_id);
    return;
  }

  // 7. Send message via Singleton IG client
  const igClient = getIgClient(env);
  const replyText = campaign.reply_link
    ? `${campaign.reply_message}\n${campaign.reply_link}`
    : campaign.reply_message;

  const result = await igClient.sendPrivateReply({
    accessToken,
    commentId: payload.comment_id,
    message: replyText,
  });

  if (result.ok) {
    // 8. Success: Update dirty sets for batch flush
    await redis.incr(`stats:campaign_dms:${campaign.id}`);
    await redis.sadd("dirty:campaigns", campaign.id);

    // If Pro, increment user month counter (Free was already pre-incremented)
    if (!preIncremented) {
      await redis.incr(monthKey);
      await redis.expire(monthKey, 86400 * 35, "NX");
    }
    const monthId = `${campaign.user_id}:${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;
    await redis.sadd("dirty:users", monthId);

    console.log(`[Queue] DM sent for comment ${payload.comment_id}.`);
    return;
  } else {
    // 9. Error handling: rollback Free pre-increment
    if (preIncremented) {
      await redis.decr(monthKey);
    }

    // Dynamic Meta Headers (App & Page usage limits)
    if (result.code === "APP_LIMIT_90" || result.code === 4) {
      const backoff = Math.pow(2, job.attemptsMade) * 60000 * 2;
      console.error(`[Queue] Global App Quota reached! Delaying job by ${backoff / 60000}m.`);
      await job.moveToDelayed(Date.now() + backoff, job.token!);
      throw new DelayedError();
    }

    if (result.code === "PAGE_LIMIT_90" || result.code === 32 || result.code === 613) {
      const backoff = Math.pow(2, job.attemptsMade) * 60000;
      console.error(`[Queue] Page Rate Limit hit for campaign ${campaign.id}. Delaying job by ${backoff / 60000}m.`);
      await job.moveToDelayed(Date.now() + backoff, job.token!);
      throw new DelayedError();
    }

    const isHardError =
      result.code === 190 ||
      result.error?.toLowerCase().includes("permission") ||
      result.error?.toLowerCase().includes("token");

    if (isHardError) {
      console.error(`[Queue] Hard Meta error for comment ${payload.comment_id}:`, result.error);
      await supabase
        .from("instagram_accounts")
        .update({ connection_status: "needs_reconnect" })
        .eq("id", igAccountMeta.id);

      await invalidateAccountCache(redis, igAccountMeta.id);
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
      console.warn(`[Queue] Cannot log failed message for comment ${payload.comment_id} without userId.`);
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

