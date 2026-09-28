import type { SupabaseClient } from "@supabase/supabase-js";
import { type Database, type Tables, type Json } from "@AutoDM/db";
import {
  type SendQueueMessage,
  getEffectivePlan,
  type PlanLimits,
  type PlanConfigRecord,
  createLogger,
  createInstagramClient,
  type InstagramClient,
  type MessageButton,
  parseLeadPrompts,
  DEFAULT_CAMPAIGN_MESSAGES,
  pickPublicReply,
  formatNameFollowupPrompt,
} from "@AutoDM/shared";
import type { createThrottles } from "./throttle";
import { type Job, DelayedError } from "bullmq";
import type Redis from "ioredis";

const log = createLogger("Queue.Send");

/**
 * Safely appends an optional branding watermark to an outbound DM.
 * Enforces Meta's 640-character template limit so that messages are never
 * rejected by the Meta Graph API.
 */
export function formatOutgoingMessage(
  rawText: string,
  hasBranding: boolean,
  brandingText?: string | null
): string {
  const cleanBranding = brandingText?.trim();
  if (!hasBranding || !cleanBranding) {
    return rawText;
  }

  const footer = `\n\n—\n${cleanBranding}`;
  const maxBodyLen = Math.max(50, 640 - footer.length);
  const safeBody = rawText.length > maxBodyLen ? rawText.slice(0, maxBodyLen).trim() : rawText;

  return `${safeBody}${footer}`;
}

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

/**
 * Kill-switch for public comment acknowledgements. Default ON. If Meta ever
 * rejects the replies edge for your token type (watch for "Public reply
 * failed" warns after deploy), set PUBLIC_REPLIES_ENABLED=false and restart
 * the consumer — DMs are completely unaffected either way.
 */
const PUBLIC_REPLIES_ENABLED = (() => {
  const raw = (process.env.PUBLIC_REPLIES_ENABLED || "").trim().toLowerCase();
  return raw !== "false" && raw !== "0" && raw !== "no";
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

  let planConfig: PlanConfigRecord | null = null;
  try {
    const rawConfigs = await redis.get("cache:plan_configs");
    if (rawConfigs) {
      const parsed = JSON.parse(rawConfigs) as PlanConfigRecord[];
      planConfig = parsed.find((c) => c.id === (subscription?.plan || "free")) || null;
    }
  } catch {
    planConfig = null;
  }

  const plan = getEffectivePlan(subscription, planConfig);
  // Brand + 640-cap EVERY outbound DM (gate prompts, lead prompts, nags,
  // consent asks — not just the asset). Central helper so no prompt path can
  // silently skip the footer or exceed Meta's limit.
  const brand = (text: string): string => formatOutgoingMessage(text, plan.hasBranding, plan.brandingText);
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

  // 5. Redis rate limits (commenter cooldown is only checked on initial comment triggers, not ongoing DM chat)
  const isDmInteraction = payload.type === "dm_interaction";

  if (!isDmInteraction && payload.comment_id) {
    const commenterCheck = await throttles.checkCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
    if (!commenterCheck.success) {
      log.info("Commenter cooldown active — dropping job", { recipient: payload.recipient_ig_scoped_id });
      if (preIncremented) await redis.decr(monthKey);
      return;
    }
  }

  const accountCheck = await throttles.checkAccountLimit(igAccountMeta.id);
  if (!accountCheck.success) {
    const retryDelay = accountCheck.retryDelayMs || 60000;
    log.info("Account hourly limit hit — delaying job", {
      accountId: igAccountMeta.id,
      delaySeconds: Math.round(retryDelay / 1000),
    });
    if (preIncremented) await redis.decr(monthKey);
    if (payload.comment_id) {
      await throttles.releaseCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
    }

    if (job.attemptsMade >= 30) {
      await logRateLimited(supabase, payload, "account_limit_exceeded", campaign.user_id);
      return;
    }
    await job.moveToDelayed(Date.now() + retryDelay, job.token!);
    throw new DelayedError();
  }

  // 6. Fetch access token securely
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
    if (payload.comment_id) {
      await throttles.releaseCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
    }
    await logFailed(supabase, payload, "missing_access_token", campaign.user_id);
    return;
  }

  const igClient = getIgClient(env);

  // 7. Branch: DM interaction vs Comment trigger
  if (isDmInteraction) {
    await handleDmInteraction({
      payload,
      campaign,
      igAccountMeta,
      accessToken,
      igClient,
      job,
      env,
      supabase,
      throttles,
      redis,
      preIncremented,
      monthKey,
      startOfMonth,
      plan,
    });
    return;
  }

  // Interaction Trigger: Check Follow Gate & Lead Capture
  const commentId = payload.comment_id;
  const recipientTarget = commentId ? { comment_id: commentId } : { id: payload.recipient_ig_scoped_id };
  let fetchedName: string | undefined;
  let fetchedUsername: string | undefined;

  // 7A. Follow Gate Enabled
  // Industry pattern (ManyChat-style): NEVER look up follow status on the
  // comment job. Meta Code 230 ("user consent required") guarantees failure
  // for strangers who never messaged the business, and a lookup error is NOT
  // proof of non-follow — gating on it false-accuses real followers and burns
  // one Graph API call per comment. Always deliver the gate DM (private reply
  // with button); verification happens on the interaction job, after the user
  // engages and consent may exist.
  if (campaign.follow_gate_enabled) {
    const expiresAt = new Date(Date.now() + 86400 * 1000).toISOString();
    const session: InteractionSessionState = {
      user_id: campaign.user_id,
      campaign_id: campaign.id,
      recipient_ig_scoped_id: payload.recipient_ig_scoped_id,
      session_type: "follow_gate",
      current_step: "follow_gate_pending",
      collected_data: {},
      retry_count: 0,
      expires_at: expiresAt,
    };

    const gateMsg = brand(
      campaign.follow_gate_message ||
      DEFAULT_CAMPAIGN_MESSAGES.followGatePrompt
    );

    const followGateButtons: MessageButton[] = [
      {
        type: "postback",
        title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton,
        payload: "CHECK_FOLLOW",
      },
    ];
    const followGateQuickReplies = [
      {
        title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton,
        payload: "CHECK_FOLLOW",
      },
    ];

    const sendResult = await sendIgMessage(
      igClient,
      accessToken,
      recipientTarget,
      gateMsg,
      followGateQuickReplies,
      followGateButtons
    );

    if (sendResult.ok) {
      await persistSession(redis, supabase, session);
      log.info("Follow gate sent to commenter", { commentId, recipient: payload.recipient_ig_scoped_id, campaignId: campaign.id, messageId: sendResult.id });
      if (commentId) {
        await postPublicReply(igClient, accessToken, campaign, commentId, redis, payload.commenter_username);
      }
      return;
    } else {
      await handleSendError(sendResult, job, payload, campaign, igAccountMeta, preIncremented, monthKey, redis, supabase, throttles);
      return;
    }
  }

  // 7B. Lead Capture Enabled (and follow gate passed or not enabled)
  if (campaign.lead_capture_enabled) {
    if (!campaign.follow_gate_enabled && typeof igClient.checkUserFollowsBusiness === "function") {
      try {
        const check = await igClient.checkUserFollowsBusiness(accessToken, payload.recipient_ig_scoped_id);
        fetchedName = check.name;
        fetchedUsername = check.username;
      } catch {
        // Non-blocking fallback if profile fetch fails
      }
    }

    const { namePrompt, emailPrompt, phonePrompt } = parseLeadPrompts(campaign.lead_prompt_message);
    let initialStep: string = "lead_email_pending";
    let promptMsg: string = emailPrompt;

    if (campaign.lead_ask_name) {
      initialStep = "lead_name_pending";
      promptMsg = namePrompt;
    } else if (campaign.lead_capture_field === "phone") {
      initialStep = "lead_phone_pending";
      promptMsg = phonePrompt;
    }

    const expiresAt = new Date(Date.now() + 86400 * 1000).toISOString();
    const session: InteractionSessionState = {
      user_id: campaign.user_id,
      campaign_id: campaign.id,
      recipient_ig_scoped_id: payload.recipient_ig_scoped_id,
      session_type: "lead_capture",
      current_step: initialStep,
      collected_data: {
        first_name: fetchedName || undefined,
        ig_username: fetchedUsername || undefined,
      },
      retry_count: 0,
      expires_at: expiresAt,
    };

    const sendResult = await sendIgMessage(
      igClient,
      accessToken,
      recipientTarget,
      brand(promptMsg)
    );

    if (sendResult.ok) {
      await persistSession(redis, supabase, session);
      log.info("Lead capture prompt sent to commenter", { commentId, recipient: payload.recipient_ig_scoped_id, campaignId: campaign.id, step: initialStep, messageId: sendResult.id });
      if (commentId) {
        await postPublicReply(igClient, accessToken, campaign, commentId, redis, payload.commenter_username);
      }
      return;
    } else {
      await handleSendError(sendResult, job, payload, campaign, igAccountMeta, preIncremented, monthKey, redis, supabase, throttles);
      return;
    }
  }

  // 7C. Direct Standard Send (neither follow gate nor lead capture enabled)
  const rawReplyText = campaign.reply_link
    ? `${campaign.reply_message}\n${campaign.reply_link}`
    : campaign.reply_message;
  const replyText = formatOutgoingMessage(rawReplyText, plan.hasBranding, plan.brandingText);

  const result = commentId
    ? await igClient.sendPrivateReply({
        accessToken,
        commentId,
        message: replyText,
      })
    : await igClient.sendMessage({
        accessToken,
        recipient: { id: payload.recipient_ig_scoped_id },
        message: replyText,
      });

  if (result.ok) {
    // Direct send IS the asset delivery for gateless campaigns.
    await recordSuccessfulDelivery(redis, campaign, preIncremented, monthKey, startOfMonth, true);
    log.info("DM sent", { commentId: payload.comment_id, campaignId: campaign.id, messageId: result.id });
    if (commentId) {
      await postPublicReply(igClient, accessToken, campaign, commentId, redis, payload.commenter_username);
    }
    return;
  } else {
    await handleSendError(result, job, payload, campaign, igAccountMeta, preIncremented, monthKey, redis, supabase, throttles);
    return;
  }
}

// =========================================================================
// INTERACTION STATE MACHINE (Follow Verification & Conversational Lead Capture)
// =========================================================================

interface InteractionContext {
  payload: SendQueueMessage;
  campaign: CampaignRow;
  igAccountMeta: IgAccountMeta;
  accessToken: string;
  igClient: InstagramClient;
  job: Job<SendQueueMessage>;
  env: NodeJS.ProcessEnv;
  supabase: Supabase;
  throttles: ReturnType<typeof createThrottles>;
  redis: Redis;
  preIncremented: boolean;
  monthKey: string;
  startOfMonth: Date;
  plan: PlanLimits;
}

async function handleDmInteraction(ctx: InteractionContext): Promise<void> {
  const { payload, campaign, igAccountMeta, accessToken, igClient, job, supabase, throttles, redis, preIncremented, monthKey, startOfMonth, plan } = ctx;
  const session = await getActiveSession(redis, supabase, payload.campaign_id, payload.recipient_ig_scoped_id);

  if (!session) {
    log.debug("No active interaction session found for DM interaction", { recipient: payload.recipient_ig_scoped_id });
    return;
  }

  const recipientId = payload.recipient_ig_scoped_id;
  const leadPrompts = campaign.lead_capture_enabled
    ? parseLeadPrompts(campaign.lead_prompt_message)
    : null;
  // Same branding/640-cap as the comment job — no interaction prompt skips it.
  const brand = (text: string): string => formatOutgoingMessage(text, plan.hasBranding, plan.brandingText);

  // Helper to deliver final asset (counts toward the campaign counter — this
  // is the "DM sent" that matters, unlike gate prompts and nags).
  const deliverAsset = async (extraPrefix?: string) => {
    // Single-flight guard: concurrent double-taps must not double-deliver.
    const guardKey = `session:delivered:${campaign.id}:${recipientId}`;
    const guard = await redis.set(guardKey, "1", "EX", 86400, "NX");
    if (!guard) {
      log.info("Asset already delivered — skipping duplicate", { recipientId, campaignId: campaign.id });
      return;
    }
    const rawDelivery = campaign.reply_link
      ? `${campaign.reply_message}\n${campaign.reply_link}`
      : campaign.reply_message;
    const deliveryText = extraPrefix ? `${extraPrefix}\n\n${rawDelivery}` : rawDelivery;
    const finalDeliveryText = formatOutgoingMessage(deliveryText, plan.hasBranding, plan.brandingText);

    const sendRes = await sendIgMessage(igClient, accessToken, { id: recipientId }, finalDeliveryText);
    if (sendRes.ok) {
      session.current_step = "completed";
      await persistSession(redis, supabase, session);
      await recordSuccessfulDelivery(redis, campaign, preIncremented, monthKey, startOfMonth, true);
      log.info("Asset delivered via DM interaction", { recipientId, campaignId: campaign.id, messageId: sendRes.id });
    } else {
      // Delivery failed — release the guard so a later retry can still send.
      await redis.del(guardKey).catch(() => {});
      await handleSendError(sendRes, job, payload, campaign, igAccountMeta, preIncremented, monthKey, redis, supabase, throttles);
    }
  };

  // Strike counter for AFFIRMATIVE non-follower nags. Atomic INCR so
  // concurrent double-taps cannot lose updates (the old read-modify-write on
  // session.retry_count could stretch "3 tries" to 4+).
  const strikeKey = `session:retries:${campaign.id}:${recipientId}`;
  const bumpStrikes = async (): Promise<number> => {
    const n = await redis.incr(strikeKey);
    if (n === 1) await redis.expire(strikeKey, 86400);
    return n;
  };

  // State 1: Follow Gate Pending — three-way branch on the lookup outcome.
  if (session.current_step === "follow_gate_pending") {
    let follows = false;
    let unknown = true;
    let fetchedName: string | undefined;
    let fetchedUsername: string | undefined;

    if (typeof igClient.checkUserFollowsBusiness === "function") {
      const check = await igClient.checkUserFollowsBusiness(accessToken, recipientId);
      follows = check.follows;
      unknown = check.unknown === true;
      fetchedName = check.name;
      fetchedUsername = check.username;
    }

    if (fetchedName && !session.collected_data.first_name) session.collected_data.first_name = fetchedName;
    if (fetchedUsername && !session.collected_data.ig_username) session.collected_data.ig_username = fetchedUsername;

    if (!unknown && follows) {
      if (campaign.lead_capture_enabled && leadPrompts) {
        if (campaign.lead_ask_name) {
          session.current_step = "lead_name_pending";
          session.retry_count = 0;
          await persistSession(redis, supabase, session);
          const nameRes = await sendIgMessage(igClient, accessToken, { id: recipientId }, brand(leadPrompts.namePrompt));
          log.info("Verified follower — advancing to lead capture", { recipientId, campaignId: campaign.id, step: "lead_name_pending", messageId: nameRes.id });
          return;
        } else if (campaign.lead_capture_field === "phone") {
          session.current_step = "lead_phone_pending";
          session.retry_count = 0;
          await persistSession(redis, supabase, session);
          const phoneRes = await sendIgMessage(
            igClient,
            accessToken,
            { id: recipientId },
            brand(leadPrompts.phonePrompt)
          );
          log.info("Verified follower — advancing to lead capture", { recipientId, campaignId: campaign.id, step: "lead_phone_pending", messageId: phoneRes.id });
          return;
        } else {
          session.current_step = "lead_email_pending";
          session.retry_count = 0;
          await persistSession(redis, supabase, session);
          const emailRes = await sendIgMessage(
            igClient,
            accessToken,
            { id: recipientId },
            brand(leadPrompts.emailPrompt)
          );
          log.info("Verified follower — advancing to lead capture", { recipientId, campaignId: campaign.id, step: "lead_email_pending", messageId: emailRes.id });
          return;
        }
      } else {
        await deliverAsset();
        return;
      }
    }

    if (!unknown && !follows) {
      // Affirmative non-follower (Meta actually answered): bounded nag, then
      // fallback delivery. Strikes: nag, nag, deliver on the 3rd interaction.
      const strikes = await bumpStrikes();
      if (strikes >= 3) {
        await deliverAsset(DEFAULT_CAMPAIGN_MESSAGES.followGateFallbackDelivery);
        return;
      }

      session.retry_count = strikes;
      await persistSession(redis, supabase, session);
      const nagRes = await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        brand(DEFAULT_CAMPAIGN_MESSAGES.followGateRetry),
        [{ title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton, payload: "CHECK_FOLLOW" }],
        [{ type: "postback", title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton, payload: "CHECK_FOLLOW" }]
      );
      log.info("Follow nag sent (affirmative non-follower)", { recipientId, campaignId: campaign.id, strike: strikes, messageId: nagRes.id });
      return;
    }

    // Unknown status (Meta Code 230 — no consent yet). This is NOT a strike:
    // the user may well be a follower; we simply cannot see it. Ask once for
    // a TEXT reply (any text grants profile consent, making the next lookup
    // real). On repeat unknowns, soft-deliver rather than nagging forever.
    const consentAsked = session.collected_data.consent_asked === true;
    if (!consentAsked) {
      session.collected_data.consent_asked = true;
      await persistSession(redis, supabase, session);
      const askRes = await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        brand(DEFAULT_CAMPAIGN_MESSAGES.consentAsk),
        [{ title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton, payload: "CHECK_FOLLOW" }],
        [{ type: "postback", title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton, payload: "CHECK_FOLLOW" }]
      );
      log.info("Follow consent prompt sent (status unknown — not counted as strike)", { recipientId, campaignId: campaign.id, messageId: askRes.id });
      return;
    }

    await deliverAsset();
    return;
  }

  // State 2: Lead Name Pending
  if (session.current_step === "lead_name_pending") {
    const rawName = (payload.comment_text || "").trim().slice(0, 50);
    session.collected_data.first_name = rawName || "there";
    const firstName = String(session.collected_data.first_name || "there");

    if (campaign.lead_capture_field === "phone") {
      session.current_step = "lead_phone_pending";
      session.retry_count = 0;
      await persistSession(redis, supabase, session);
      const msg = brand(formatNameFollowupPrompt(firstName, "phone", leadPrompts?.phonePrompt));
      await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        msg
      );
      return;
    } else {
      session.current_step = "lead_email_pending";
      session.retry_count = 0;
      await persistSession(redis, supabase, session);
      const msg = brand(formatNameFollowupPrompt(firstName, "email", leadPrompts?.emailPrompt));
      await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        msg
      );
      return;
    }
  }

  // State 3: Lead Email Pending
  if (session.current_step === "lead_email_pending") {
    const rawEmail = (payload.comment_text || "").trim();
    const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail);

    if (!isEmailValid) {
      if (session.retry_count >= 2) {
        await deliverAsset();
        return;
      }
      session.retry_count++;
      await persistSession(redis, supabase, session);
      await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        brand(DEFAULT_CAMPAIGN_MESSAGES.invalidEmail)
      );
      return;
    }

    session.collected_data.email = rawEmail;

    if (campaign.lead_capture_field === "both" && !session.collected_data.phone) {
      session.current_step = "lead_phone_pending";
      session.retry_count = 0;
      await persistSession(redis, supabase, session);
      await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        brand(leadPrompts?.phonePrompt || DEFAULT_CAMPAIGN_MESSAGES.secondStepPhone)
      );
      return;
    }

    // Lead collection complete!
    await saveCollectedLead(supabase, redis, campaign, recipientId, session.collected_data);
    await deliverAsset();
    return;
  }

  // State 4: Lead Phone Pending
  if (session.current_step === "lead_phone_pending") {
    const rawPhone = (payload.comment_text || "").trim();
    const digits = rawPhone.replace(/\D/g, "");
    const isPhoneValid = digits.length >= 7 && digits.length <= 15;

    if (!isPhoneValid) {
      if (session.retry_count >= 2) {
        await deliverAsset();
        return;
      }
      session.retry_count++;
      await persistSession(redis, supabase, session);
      await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        brand(DEFAULT_CAMPAIGN_MESSAGES.invalidPhone)
      );
      return;
    }

    session.collected_data.phone = rawPhone;

    if (campaign.lead_capture_field === "both" && !session.collected_data.email) {
      session.current_step = "lead_email_pending";
      session.retry_count = 0;
      await persistSession(redis, supabase, session);
      await sendIgMessage(
        igClient,
        accessToken,
        { id: recipientId },
        brand(leadPrompts?.emailPrompt || DEFAULT_CAMPAIGN_MESSAGES.secondStepEmail)
      );
      return;
    }

    // Lead collection complete!
    await saveCollectedLead(supabase, redis, campaign, recipientId, session.collected_data);
    await deliverAsset();
    return;
  }
}

// =========================================================================
// HELPER FUNCTIONS FOR INTERACTION SESSIONS & SENDING
// =========================================================================

interface SendResult {
  ok: boolean;
  code?: number | string;
  error?: string;
  id?: string;
}

interface InteractionSessionState {
  id?: string;
  user_id: string;
  campaign_id: string;
  recipient_ig_scoped_id: string;
  session_type: string;
  current_step: string;
  collected_data: Record<string, unknown>;
  retry_count: number;
  expires_at: string;
}

async function sendIgMessage(
  igClient: InstagramClient,
  accessToken: string,
  recipient: { comment_id?: string; id?: string },
  text: string,
  quickReplies?: Array<{ title: string; payload: string }>,
  buttons?: MessageButton[]
): Promise<SendResult> {
  if (typeof igClient.sendMessage === "function") {
    return igClient.sendMessage({
      accessToken,
      recipient: recipient.comment_id ? { comment_id: recipient.comment_id } : { id: recipient.id! },
      message: text,
      quickReplies,
      buttons,
    });
  }
  if (recipient.comment_id) {
    return igClient.sendPrivateReply({
      accessToken,
      commentId: recipient.comment_id,
      message: text,
    });
  }
  return { ok: false, error: "Direct DM requires sendMessage client method" };
}

/**
 * Posts a neutral rotating acknowledgement under the follower's comment
 * ("Sent! Please check your DM"). Strictly non-fatal: any failure is logged
 * as a warning and the job continues — a missing public reply must never
 * block or retry DM delivery.
 */
async function postPublicReply(
  igClient: InstagramClient,
  accessToken: string,
  campaign: CampaignRow,
  commentId: string,
  redis: Redis,
  commenterUsername?: string | null
): Promise<void> {
  if (!PUBLIC_REPLIES_ENABLED) return;
  // Per-campaign creator toggle (defaults true; older cached rows without the
  // column read as enabled). Older rows predate the column — treat missing as
  // enabled so existing campaigns keep the behavior.
  if ((campaign as { public_reply_enabled?: boolean }).public_reply_enabled === false) {
    return;
  }
  try {
    const idx = await redis.incr(`stats:public_reply_idx:${campaign.id}`);
    const text = pickPublicReply((Number(idx) || 1) - 1, commenterUsername);
    const res = await igClient.replyToCommentPublicly({ accessToken, commentId, message: text });
    if (res.ok) {
      log.info("Public reply posted", { commentId, campaignId: campaign.id, messageId: res.id });
    } else {
      log.warn("Public reply failed (non-fatal, DM already sent)", {
        commentId,
        campaignId: campaign.id,
        error: res.error,
        code: res.code,
      });
    }
  } catch (err) {
    log.warn("Public reply failed (non-fatal, DM already sent)", { err, commentId, campaignId: campaign.id });
  }
}

async function recordSuccessfulDelivery(
  redis: Redis,
  campaign: CampaignRow,
  preIncremented: boolean,
  monthKey: string,
  startOfMonth: Date,
  countAsset = true
): Promise<void> {
  // The campaign counter measures ASSETS DELIVERED, not API sends — gate
  // prompts, nags and consent asks must not inflate it. The monthly quota
  // counter (synced via dirty:users) keeps counting every send.
  if (countAsset) {
    await redis.incr(`stats:campaign_dms:${campaign.id}`);
    await redis.sadd("dirty:campaigns", campaign.id);
  }

  if (!preIncremented) {
    await incrQuotaMonth(redis, monthKey);
  }
  const monthId = `${campaign.user_id}:${startOfMonth.getUTCFullYear()}_${startOfMonth.getUTCMonth() + 1}`;
  await redis.sadd("dirty:users", monthId);
}

async function saveCollectedLead(
  supabase: Supabase,
  redis: Redis,
  campaign: CampaignRow,
  recipientId: string,
  data: Record<string, unknown>
): Promise<void> {
  try {
    const { error } = await supabase.from("leads").upsert(
      {
        campaign_id: campaign.id,
        campaign_name: campaign.name || null,
        user_id: campaign.user_id,
        ig_account_id: campaign.ig_account_id,
        recipient_ig_scoped_id: recipientId,
        email: typeof data.email === "string" ? data.email : null,
        phone: typeof data.phone === "string" ? data.phone : null,
        first_name: typeof data.first_name === "string" ? data.first_name : null,
        ig_username: typeof data.ig_username === "string" ? data.ig_username : null,
      },
      { onConflict: "campaign_id,recipient_ig_scoped_id" }
    );

    if (error) {
      log.error("Failed to upsert lead row", { error, campaignId: campaign.id, recipientId });
      return;
    }

    await redis.incr(`stats:campaign_leads:${campaign.id}`);
    await redis.sadd("dirty:campaign_leads", campaign.id);
  } catch (err) {
    log.error("Failed to insert lead row", { err, campaignId: campaign.id, recipientId });
  }
}

/** Per-(campaign, recipient) session key — a user engaging two campaigns at
 *  once must not overwrite/steal the other's session. */
export function sessionKeyFor(campaignId: string, recipientId: string): string {
  return `session:interaction:${campaignId}:${recipientId}`;
}

/**
 * Legacy pointer key (per-recipient only). Still WRITTEN on every persist so
 * the webhook-worker's fast path can resolve campaign routing, and still READ
 * as a deploy-window fallback. Never the source of truth for job processing.
 */
export function sessionPointerKey(recipientId: string): string {
  return `session:interaction:${recipientId}`;
}

async function getActiveSession(
  redis: Redis,
  supabase: Supabase,
  campaignId: string,
  recipientId: string
): Promise<InteractionSessionState | null> {
  const sessionKey = sessionKeyFor(campaignId, recipientId);
  const cached = await redis.get(sessionKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {
      await redis.del(sessionKey).catch(() => {});
    }
  }

  // Deploy-window fallback: sessions written by the previous build lived only
  // under the pointer key. Accept only when it belongs to this campaign.
  const legacyPointerKey = sessionPointerKey(recipientId);
  const legacy = await redis.get(legacyPointerKey);
  if (legacy) {
    try {
      const parsed = JSON.parse(legacy) as InteractionSessionState;
      if (parsed && parsed.campaign_id === campaignId && parsed.current_step) {
        await redis.set(sessionKey, JSON.stringify(parsed), "EX", 86400).catch(() => {});
        return parsed;
      }
    } catch {
      // Fall through to the DB lookup below.
    }
  }

  const { data: dbSession } = await supabase
    .from("interaction_sessions")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("recipient_ig_scoped_id", recipientId)
    .gt("expires_at", new Date().toISOString())
    .neq("current_step", "completed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (dbSession) {
    const session: InteractionSessionState = {
      id: dbSession.id,
      user_id: dbSession.user_id,
      campaign_id: dbSession.campaign_id,
      recipient_ig_scoped_id: dbSession.recipient_ig_scoped_id,
      session_type: dbSession.session_type,
      current_step: dbSession.current_step,
      collected_data: (dbSession.collected_data as Record<string, unknown>) || {},
      retry_count: dbSession.retry_count,
      expires_at: dbSession.expires_at,
    };
    const remainingSec = Math.max(
      60,
      Math.floor((new Date(dbSession.expires_at).getTime() - Date.now()) / 1000)
    );
    await redis.set(sessionKey, JSON.stringify(session), "EX", remainingSec);
    return session;
  }

  // Delivery-first fallback: the routing pointer is only a heuristic, so a tap
  // can arrive under campaign A while the live session belongs to campaign B
  // (user engaging two campaigns at once). Dropping that real user is worse
  // than cross-campaign adoption — take their most recent active session.
  const { data: anySession } = await supabase
    .from("interaction_sessions")
    .select("*")
    .eq("recipient_ig_scoped_id", recipientId)
    .gt("expires_at", new Date().toISOString())
    .neq("current_step", "completed")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (anySession) {
    log.warn("Adopting session from another campaign (stale routing) rather than dropping the user", {
      recipientId,
      routedCampaignId: campaignId,
      adoptedCampaignId: (anySession as { campaign_id?: string }).campaign_id,
    });
    const adopted: InteractionSessionState = {
      id: anySession.id,
      user_id: anySession.user_id,
      campaign_id: anySession.campaign_id,
      recipient_ig_scoped_id: anySession.recipient_ig_scoped_id,
      session_type: anySession.session_type,
      current_step: anySession.current_step,
      collected_data: (anySession.collected_data as Record<string, unknown>) || {},
      retry_count: anySession.retry_count,
      expires_at: anySession.expires_at,
    };
    const adoptKey = sessionKeyFor(adopted.campaign_id, recipientId);
    const adoptTtl = Math.max(
      60,
      Math.floor((new Date(adopted.expires_at).getTime() - Date.now()) / 1000)
    );
    await redis.set(adoptKey, JSON.stringify(adopted), "EX", adoptTtl).catch(() => {});
    return adopted;
  }

  return null;
}

async function persistSession(
  redis: Redis,
  supabase: Supabase,
  session: InteractionSessionState
): Promise<void> {
  const sessionKey = sessionKeyFor(session.campaign_id, session.recipient_ig_scoped_id);
  const pointerKey = sessionPointerKey(session.recipient_ig_scoped_id);

  if (session.current_step === "completed") {
    await redis.del(sessionKey).catch(() => {});
    await redis.del(pointerKey).catch(() => {});
    await redis.del(`session:retries:${session.campaign_id}:${session.recipient_ig_scoped_id}`).catch(() => {});
    if (session.id) {
      await supabase
        .from("interaction_sessions")
        .update({
          current_step: "completed",
          collected_data: session.collected_data as unknown as Json,
          updated_at: new Date().toISOString(),
        })
        .eq("id", session.id);
    } else {
      await supabase
        .from("interaction_sessions")
        .update({
          current_step: "completed",
          collected_data: session.collected_data as unknown as Json,
          updated_at: new Date().toISOString(),
        })
        .eq("campaign_id", session.campaign_id)
        .eq("recipient_ig_scoped_id", session.recipient_ig_scoped_id);
    }
    return;
  }

  await redis.set(sessionKey, JSON.stringify(session), "EX", 86400);
  await redis.set(pointerKey, JSON.stringify({ campaign_id: session.campaign_id }), "EX", 86400).catch(() => {});

  if (session.id) {
    await supabase
      .from("interaction_sessions")
      .update({
        current_step: session.current_step,
        collected_data: session.collected_data as unknown as Json,
        retry_count: session.retry_count,
        updated_at: new Date().toISOString(),
      })
      .eq("id", session.id);
  } else {
    try {
      const query = supabase
        .from("interaction_sessions")
        .upsert(
          {
            user_id: session.user_id,
            campaign_id: session.campaign_id,
            recipient_ig_scoped_id: session.recipient_ig_scoped_id,
            session_type: session.session_type,
            current_step: session.current_step,
            collected_data: session.collected_data as unknown as Json,
            retry_count: session.retry_count,
            expires_at: session.expires_at,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "campaign_id,recipient_ig_scoped_id" }
        );

      type UpsertQueryWithSelect = {
        select?: (columns: string) => {
          maybeSingle: () => Promise<{ data: { id?: string } | null; error: unknown }>;
        };
      };
      const queryWithSelect = query as unknown as UpsertQueryWithSelect;
      if (typeof queryWithSelect.select === "function") {
        const { data, error } = await queryWithSelect.select("id").maybeSingle();
        if (error) {
          log.error("Failed to persist interaction session to Supabase", { err: error });
        } else if (data?.id) {
          session.id = data.id;
  await redis.set(sessionKey, JSON.stringify(session), "EX", 86400);
  // Pointer keeps the webhook-worker's fast routing path working.
  await redis.set(pointerKey, JSON.stringify({ campaign_id: session.campaign_id }), "EX", 86400).catch(() => {});
        }
      } else {
        const { error } = await query;
        if (error) {
          log.error("Failed to persist interaction session to Supabase", { err: error });
        }
      }
    } catch (err) {
      log.error("Failed to persist interaction session to Supabase", { err });
    }
  }

}

async function handleSendError(
  result: SendResult,
  job: Job<SendQueueMessage>,
  payload: SendQueueMessage,
  campaign: CampaignRow,
  igAccountMeta: IgAccountMeta,
  preIncremented: boolean,
  monthKey: string,
  redis: Redis,
  supabase: Supabase,
  throttles: ReturnType<typeof createThrottles>
): Promise<void> {
  if (preIncremented) {
    await redis.decr(monthKey);
  }
  if (payload.comment_id) {
    await throttles.releaseCommenterLimit(campaign.id, payload.recipient_ig_scoped_id);
  }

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

  // The comment already has its one private reply — nothing new was sent, so
  // there is nothing to retry. Terminal drop with a truthful log line (this
  // used to be misreported as success upstream; it never is).
  if (result.code === "ALREADY_REPLIED") {
    log.warn("Comment already has a private reply — dropping job without retrying", {
      commentId: payload.comment_id,
      campaignId: campaign.id,
    });
    await logFailed(supabase, payload, "already_replied", campaign.user_id);
    return;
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
  }

  const isUnrecoverableRecipientError =
    typeof result.error === "string" &&
    (result.error.includes("must be a valid ID string") ||
      result.error.includes("does not exist, cannot be loaded") ||
      result.error.includes("already has a reply") ||
      result.error.includes("cannot send messages to this user"));

  if (isUnrecoverableRecipientError) {
    log.warn("Unrecoverable recipient error — dropping job without retrying", {
      err: result.error,
      commentId: payload.comment_id,
      code: result.code,
    });
    await logFailed(supabase, payload, "meta_unrecoverable_recipient", campaign.user_id);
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
      comment_id: payload.comment_id || `dm_${payload.recipient_ig_scoped_id}`,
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
      comment_id: payload.comment_id || `dm_${payload.recipient_ig_scoped_id}`,
      recipient_ig_scoped_id: payload.recipient_ig_scoped_id,
      status: "rate_limited",
      meta_error: reason,
    });
  } catch (err) {
    log.error("Failed to write rate_limited message_log row", { err, commentId: payload.comment_id });
  }
}

