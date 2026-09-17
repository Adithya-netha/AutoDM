import type { SupabaseClient } from "@supabase/supabase-js";
import { type Database, type Tables, type Json } from "@AutoDM/db";
import {
  type SendQueueMessage,
  getEffectivePlan,
  createLogger,
  createInstagramClient,
  type InstagramClient,
} from "@AutoDM/shared";
import type { createThrottles } from "./throttle";
import { type Job, DelayedError } from "bullmq";
import type Redis from "ioredis";

const log = createLogger("Queue.Send");

// Opt-2b: atomic INCR + guaranteed TTL (same orphan-key flaw as the web
// limiters had — a TTL-less month key would silently eat quota forever).
const QUOTA_INCR_LUA = `
local c = redis.call('INCR', KEYS[1])
if c == 1 or redis.call('TTL', KEYS[1]) == -1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return c
`;

async function incrQuotaMonth(redis: Redis, monthKey: string): Promise<number> {
  const count = (await redis.eval(QUOTA_INCR_LUA, 1, monthKey, String(86400 * 35))) as number;
  return count || 1;
}

type Supabase = SupabaseClient<Database>;
type CampaignRow = Tables<"campaigns">;
/** Shape of instagram_accounts metadata stored in Redis (never the token). */
type IgAccountMeta = Pick<
  Tables<"instagram_accounts">,
  "id" | "user_id" | "ig_business_account_id" | "connection_status" | "token_expires_at"
>;
type SubscriptionLite = Pick<Tables<"subscriptions">, "plan" | "status" | "dms_sent_this_month">;

/** Cache-Aside TTL for campaign/account/subscription metadata (seconds). */
const CACHE_TTL_SECONDS = (() => {
  const parsed = parseInt(process.env.CACHE_TTL_SECONDS || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 300;
})();

// Module-level singleton Instagram client
let cachedIgClient: InstagramClient | null = null;
function getIgClient(env: NodeJS.ProcessEnv): InstagramClient {
  if (!cachedIgClient) {
    cachedIgClient = createInstagramClient({
      META_APP_ID: env.META_APP_ID ?? "",
      META_APP_SECRET: env.META_APP_SECRET ?? "",
      INSTAGRAM_API_VERSION: env.INSTAGRAM_API_VERSION || "v26.0",
      GRAPH_API_TIMEOUT_MS: env.GRAPH_API_TIMEOUT_MS,
    });
  }
  return cachedIgClient;
}

/**
 * Memory-bounded LRU cache with TTL expiration.
 * Prevents memory leaks under continuous high-volume workloads on a 2GB VPS.
 */
class BoundedTtlCache<K, V> {
  private readonly map = new Map<K, { value: V; expiresAt: number }>();
  constructor(private readonly maxSize = 1000, private readonly ttlMs = 60_000) {}

  get(key: K): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    // Re-insert to maintain LRU order (most recently accessed at the end)
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxSize) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  delete(key: K): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }
}

const tokenMemoryCache = new BoundedTtlCache<string, string>(1000, 60 * 1000);

/** Clears the in-memory access token cache (useful for test isolation). */
export function clearTokenMemoryCache(): void {
  tokenMemoryCache.clear();
}

/** Evicts cached IG account metadata (e.g. after a hard token error). */
async function invalidateAccountCache(redis: Redis, igAccountId: string): Promise<void> {
  tokenMemoryCache.delete(igAccountId);
  await redis.del(`cache:ig_account:${igAccountId}`).catch(() => {});
}

export async function processMessage(
  job: Job<SendQueueMessage>,
  env: NodeJS.ProcessEnv,
  supabase: Supabase,
  throttles: ReturnType<typeof createThrottles>,
  redis: Redis
): Promise<void> {
  const payload = job.data;

  // 1. Load campaign via Cache-Aside (TTL 300s)
  const campaignCacheKey = `cache:campaign_by_id:${payload.campaign_id}`;
  let campaign: CampaignRow | null = null;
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
      log.warn("Campaign missing — dropping job", { campaignId: payload.campaign_id, commentId: payload.comment_id });
      await logFailed(supabase, payload, "campaign_missing");
      return;
    }

    campaign = dbCampaign;
    await redis.set(campaignCacheKey, JSON.stringify(campaign), "EX", CACHE_TTL_SECONDS);
  }

  if (campaign.status !== "active") {
    log.info("Campaign is not active — dropping job", { campaignId: campaign.id, commentId: payload.comment_id });
    return; // BullMQ acks
  }

  // 2. Load IG Account metadata via Cache-Aside (TTL 300s - NEVER store access token in cache!)
  const accountCacheKey = `cache:ig_account:${campaign.ig_account_id}`;
  let igAccountMeta: IgAccountMeta | null = null;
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
      log.warn("IG account missing — dropping job", { campaignId: campaign.id });
      await logFailed(supabase, payload, "ig_account_missing", campaign.user_id);
      return;
    }

    igAccountMeta = dbAccount;
    await redis.set(accountCacheKey, JSON.stringify(igAccountMeta), "EX", CACHE_TTL_SECONDS);
  }

  if (igAccountMeta.connection_status === "needs_reconnect" || igAccountMeta.connection_status === "expired") {
    log.info("IG account is disconnected — dropping job", { campaignId: campaign.id, accountId: igAccountMeta.id });
    await logFailed(supabase, payload, "ig_needs_reconnect", campaign.user_id);
    return;
  }

  // 3. Load Subscription via Cache-Aside (TTL 300s)
  const subCacheKey = `cache:subscription:${campaign.user_id}`;
  let subscription: SubscriptionLite | null = null;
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
      .select("plan, status, dms_sent_this_month, max_sends_per_month, max_campaigns, custom_plan_name")
      .eq("user_id", campaign.user_id)
      .maybeSingle();

    subscription = dbSub || {
      plan: "free",
      status: "inactive",
      dms_sent_this_month: 0,
      max_sends_per_month: null,
      max_campaigns: null,
      custom_plan_name: null,
    };
    await redis.set(subCacheKey, JSON.stringify(subscription), "EX", CACHE_TTL_SECONDS);
  }

  const plan = getEffectivePlan(subscription);
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);
  const monthKey = `stats:user_month_dms:${campaign.user_id}:${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;
  let preIncremented = false;

  // 4. Enforce monthly plan cap with ATOMIC PRE-INCREMENT before Meta send (Free: 1,000 / Pro: 100,000)
  if (typeof plan.maxSendsPerMonth === "number" && plan.maxSendsPerMonth > 0) {
    const currentCount = await incrQuotaMonth(redis, monthKey);
    preIncremented = true;

    if (currentCount > plan.maxSendsPerMonth) {
      log.info(`${plan.name} monthly quota cap exceeded — dropping job`, {
        userId: campaign.user_id,
        plan: plan.id,
        currentCount,
        maxSendsPerMonth: plan.maxSendsPerMonth,
      });
      await redis.decr(monthKey);
      preIncremented = false;
      await logRateLimited(supabase, payload, `${plan.id}_tier_monthly_cap`, campaign.user_id);
      return;
    }
  }

  // 5. Redis rate limits
  const commenterCheck = await throttles.checkCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
  if (!commenterCheck.success) {
    log.info("Commenter cooldown active — dropping job", { recipient: payload.recipient_ig_scoped_id });
    if (preIncremented) await redis.decr(monthKey);
    return;
  }

  const accountCheck = await throttles.checkAccountLimit(igAccountMeta.id);
  if (!accountCheck.success) {
    const retryDelay = accountCheck.retryDelayMs || 60000;
    log.info("Account hourly limit hit — delaying job", {
      accountId: igAccountMeta.id,
      delaySeconds: Math.round(retryDelay / 1000),
    });
    if (preIncremented) await redis.decr(monthKey);
    await throttles.releaseCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);

    if (job.attemptsMade >= 30) {
      await logRateLimited(supabase, payload, "account_limit_exceeded", campaign.user_id);
      return;
    }
    await job.moveToDelayed(Date.now() + retryDelay, job.token!);
    throw new DelayedError();
  }

  // 6. Fetch access token securely — check worker in-memory cache first,
  //    falling back to service-role-only instagram_tokens table.
  let accessToken: string | null = tokenMemoryCache.get(igAccountMeta.id) ?? null;

  if (!accessToken) {
    const { data: tokenRow } = await supabase
      .from("instagram_tokens")
      .select("access_token")
      .eq("account_id", igAccountMeta.id)
      .maybeSingle();

    if (tokenRow?.access_token) {
      accessToken = tokenRow.access_token;
      tokenMemoryCache.set(igAccountMeta.id, accessToken);
    }
  }

  if (!accessToken) {
    log.error("Missing access token for connected account", { accountId: igAccountMeta.id });
    if (preIncremented) await redis.decr(monthKey);
    await throttles.releaseCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
    await logFailed(supabase, payload, "missing_access_token", campaign.user_id);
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
    // 8. Success: Update dirty sets for batch flush.
    // NOTE: successful sends intentionally do NOT write message_log rows —
    // sent-counts live in Redis (stats:campaign_dms / user month counters)
    // and are flushed to Postgres by the batched stats sync in index.ts.
    // message_log carries only failure/rate-limit outcomes (one row per
    // comment_id, enforced by its unique constraint).
    await redis.incr(`stats:campaign_dms:${campaign.id}`);
    await redis.sadd("dirty:campaigns", campaign.id);

    // If Pro, increment user month counter (Free was already pre-incremented)
    if (!preIncremented) {
      await incrQuotaMonth(redis, monthKey);
    }
    const monthId = `${campaign.user_id}:${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;
    await redis.sadd("dirty:users", monthId);

    log.info("DM sent", { commentId: payload.comment_id, campaignId: campaign.id });
    return;
  } else {
    // 9. Error handling: rollback Free pre-increment and release commenter lock for retries
    if (preIncremented) {
      await redis.decr(monthKey);
    }
    await throttles.releaseCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);

    // Dynamic Meta Headers (App & Page usage limits)
    if (result.code === "APP_LIMIT_90" || result.code === 4) {
      const backoff = Math.pow(2, job.attemptsMade) * 60000 * 2;
      log.warn("Global Meta app quota reached — delaying job", { delayMinutes: backoff / 60000 });
      await job.moveToDelayed(Date.now() + backoff, job.token!);
      throw new DelayedError();
    }

    if (result.code === "PAGE_LIMIT_90" || result.code === 32 || result.code === 613) {
      const backoff = Math.pow(2, job.attemptsMade) * 60000;
      log.warn("IG account rate limit hit — delaying job", {
        campaignId: campaign.id,
        delayMinutes: backoff / 60000,
      });
      await job.moveToDelayed(Date.now() + backoff, job.token!);
      throw new DelayedError();
    }

    const isHardError =
      result.code === 190 ||
      (typeof result.error === "string" &&
        (result.error.includes("OAuthException") ||
          result.error.toLowerCase().includes("invalid oauth access token") ||
          result.error.toLowerCase().includes("error validating access token")));

    if (isHardError) {
      log.error("Hard Meta error — marking account needs_reconnect", {
        err: result.error,
        commentId: payload.comment_id,
        accountId: igAccountMeta.id,
      });
      await supabase
        .from("instagram_accounts")
        .update({ connection_status: "needs_reconnect", updated_at: new Date().toISOString() })
        .eq("id", igAccountMeta.id);

      await invalidateAccountCache(redis, igAccountMeta.id);
      await logFailed(supabase, payload, "meta_hard_error", campaign.user_id);
      return;
    } else {
      log.warn("Soft Meta error — will retry with delay", {
        err: result.error,
        commentId: payload.comment_id,
        code: result.code,
      });
      if (job.attemptsMade >= 5) {
        await logFailed(supabase, payload, "meta_soft_error_exhausted", campaign.user_id);
        return;
      }
      await job.moveToDelayed(Date.now() + 60000, job.token!);
      throw new DelayedError();
    }
  }
}

async function logFailed(supabase: Supabase, payload: SendQueueMessage, reason: string, userId?: string) {
  try {
    if (!userId) {
      log.warn("Cannot write failed message_log row without a userId — persisting to dead_letters", {
        commentId: payload.comment_id,
        campaignId: payload.campaign_id,
        reason,
      });
      await supabase.from("dead_letters").insert({
        queue_name: "SEND_QUEUE",
        payload: payload as unknown as Json,
        error: `Job failed without userId: ${reason}`,
      });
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
    log.error("Failed to write failed message_log row", { err, commentId: payload.comment_id });
  }
}

async function logRateLimited(supabase: Supabase, payload: SendQueueMessage, reason: string, userId: string) {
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
    log.error("Failed to write rate_limited message_log row", { err, commentId: payload.comment_id });
  }
}

