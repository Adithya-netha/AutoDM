import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { type Database, type Tables } from "@AutoDM/db";
import { commentMatchesKeyword, createLogger, type SendQueueMessage, type TriggerType } from "@AutoDM/shared";
import type { ParsedComment, ParsedDmInteraction, ParsedStoryInteraction } from "./parse-comment";
import type { Queue } from "bullmq";
import type Redis from "ioredis";

const log = createLogger("Webhook.Match");

/**
 * Total BullMQ attempts per send job before it lands in dead_letters.
 * Retries cover transient infrastructure failures (DB/Redis/network);
 * Meta rate-limit delays use DelayedError and do NOT consume attempts.
 */
const SEND_JOB_MAX_ATTEMPTS = (() => {
  const parsed = parseInt(process.env.QUEUE_MAX_ATTEMPTS || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 6;
})();

type Supabase = SupabaseClient<Database>;
type CampaignRow = Tables<"campaigns">;

/** Active campaign row as returned by the !inner join with its account's
 *  connection_status — this is also the shape persisted to Redis. */
interface ActiveCampaign extends CampaignRow {
  instagram_accounts: { connection_status: string };
}

// Module-level singleton Supabase client
let cachedSupabase: Supabase | null = null;
function getSupabase(env: NodeJS.ProcessEnv) {
  if (!cachedSupabase) {
    const supabaseUrl = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      throw new Error("Missing Supabase URL or Service Role Key in Env");
    }

    cachedSupabase = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedSupabase;
}

// How long a lock-waiter waits for the cache-populating winner before giving up
const CACHE_WAIT_ATTEMPTS = 5;
const CACHE_WAIT_MS = 60;

function isValidCampaignArray(value: unknown): value is ActiveCampaign[] {
  return (
    Array.isArray(value) &&
    value.every(
      (c) =>
        typeof c === "object" &&
        c !== null &&
        typeof (c as Record<string, unknown>).id === "string" &&
        typeof (c as Record<string, unknown>).trigger_keyword === "string"
    )
  );
}

/** Reads cached campaigns for a media id; returns null on cache miss. */
async function readCachedCampaigns(redis: Redis, cacheKey: string): Promise<ActiveCampaign[] | null> {
  const cached = await redis.get(cacheKey);
  if (cached === null) return null;
  try {
    const parsed: unknown = JSON.parse(cached);
    if (!Array.isArray(parsed)) return [];
    return isValidCampaignArray(parsed) ? parsed : [];
  } catch {
    // Corrupt cache entry — treat as empty so the mutex can repopulate
    await redis.del(cacheKey).catch(() => {});
    return null;
  }
}

/**
 * Loads active campaigns for a media_id via Cache-Aside with a singleflight
 * mutex to prevent thundering-herd stampedes against Postgres.
 * Returns null when the state could not be determined (lock contention timeout).
 */
async function loadCampaignsForMedia(
  supabase: Supabase,
  redis: Redis,
  mediaId: string
): Promise<ActiveCampaign[] | null> {
  const cacheKey = `cache:campaigns:${mediaId}`;

  const cached = await readCachedCampaigns(redis, cacheKey);
  if (cached !== null) {
    return cached;
  }

  // Cache miss: Acquire singleflight mutex lock so only one worker queries Postgres
  const lockKey = `lock:campaigns:${mediaId}`;
  const acquired = await redis.set(lockKey, "1", "EX", 5, "NX");

  if (!acquired) {
    // Another worker is populating the cache — wait briefly for it, then re-read
    for (let attempt = 0; attempt < CACHE_WAIT_ATTEMPTS; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, CACHE_WAIT_MS));
      const retry = await readCachedCampaigns(redis, cacheKey);
      if (retry !== null) {
        return retry;
      }
    }
    // Winner failed or is too slow — caller decides how to recover
    return null;
  }

  try {
    // Winner: Query Supabase once for active campaigns on this post
    const { data, error: campaignsError } = await supabase
      .from("campaigns")
      .select("*, instagram_accounts!inner(connection_status)")
      .eq("trigger_post_id", mediaId)
      .eq("status", "active")
      .eq("instagram_accounts.connection_status", "connected");

    if (campaignsError) {
      log.error("Failed to fetch campaigns for media", { mediaId, err: campaignsError });
      throw new Error(campaignsError.message);
    }

    const campaigns = data || [];
    // Cache active campaigns for 5 minutes (300s), or empty results for 10s
    // (10s negative cache prevents prolonged lockouts when a creator posts a test comment right as campaign is saved)
    const ttl = campaigns.length > 0 ? 300 : 10;
    await redis.set(cacheKey, JSON.stringify(campaigns), "EX", ttl);
    return campaigns;
  } finally {
    await redis.del(lockKey).catch(() => {});
  }
}

/**
 * Idempotently processes comments by checking Redis in-memory deduplication,
 * finding matching active campaigns with cache-stampede protection, and enqueueing to BullMQ.
 *
 * No-comment-loss guarantee: the `seen` dedup key is released whenever a comment
 * cannot be safely processed (transient errors, lock contention timeouts, enqueue
 * failures), allowing Meta redelivery or a later webhook to reprocess it.
 */
export async function matchAndEnqueueComments(
  comments: ParsedComment[],
  sendQueue: Queue,
  redis: Redis,
  env: NodeJS.ProcessEnv
): Promise<void> {
  if (comments.length === 0) return;

  const supabase = getSupabase(env);

  // 1. Pipelined in-memory deduplication across all comments in the payload (24h TTL)
  const pipeline = redis.pipeline();
  for (const comment of comments) {
    pipeline.set(`seen:comment:${comment.comment_id}`, "1", "EX", 86400, "NX");
  }
  const dedupResults = await pipeline.exec();

  // In-memory cache of resolved campaigns per media_id scoped to this webhook payload batch
  const batchMediaCampaigns = new Map<string, ActiveCampaign[] | null>();

  for (let i = 0; i < comments.length; i++) {
    const comment = comments[i];
    const isNew = dedupResults && dedupResults[i] && dedupResults[i][1] === "OK";

    if (!isNew) {
      // Already seen / processed
      continue;
    }

    try {
      let campaigns = batchMediaCampaigns.get(comment.media_id);
      if (campaigns === undefined) {
        campaigns = await loadCampaignsForMedia(supabase, redis, comment.media_id);
        batchMediaCampaigns.set(comment.media_id, campaigns);
      }

      if (campaigns === null) {
        // Could not determine campaign state (lock contention timeout).
        // Release dedup so this comment can be reprocessed later instead of being lost.
        await redis.del(`seen:comment:${comment.comment_id}`).catch(() => {});
        continue;
      }

      // 2. Match trigger keyword & enqueue
      // Sort campaigns so keyword-specific automations are evaluated first before catch-all (match_all_comments)
      const sortedCampaigns = [...campaigns].sort((a, b) => {
        if (a.match_all_comments && !b.match_all_comments) return 1;
        if (!a.match_all_comments && b.match_all_comments) return -1;
        return 0;
      });

      for (const campaign of sortedCampaigns) {
        const isMatched =
          Boolean(campaign.match_all_comments) ||
          commentMatchesKeyword(comment.text, campaign.trigger_keyword);

        if (isMatched) {
          const message: SendQueueMessage = {
            campaign_id: campaign.id,
            recipient_ig_scoped_id: comment.commenter_ig_scoped_id,
            comment_id: comment.comment_id,
            media_id: comment.media_id,
            comment_text: comment.text,
            // Webhook-provided username for the @mention public reply.
            // Optional — absent for some private/restricted senders.
            commenter_username: comment.commenter_username,
            enqueued_at: new Date().toISOString(),
          };

          try {
            await sendQueue.add("send-reply", message, {
              jobId: `comment-${comment.comment_id}`, // BullMQ-level deduplication
              removeOnComplete: 500,
              removeOnFail: 1000,
              // Retry genuine failures with exponential backoff; the consumer
              // writes to dead_letters once the final attempt fails.
              attempts: SEND_JOB_MAX_ATTEMPTS,
              backoff: { type: "exponential", delay: 30000 }, // 30s → 1m → 2m → ...
            });
          } catch (enqueueErr) {
            // Roll back dedup so the comment isn't silently lost
            await redis.del(`seen:comment:${comment.comment_id}`).catch(() => {});
            throw enqueueErr;
          }

          log.debug("Enqueued send job", {
            campaignId: campaign.id,
            commentId: comment.comment_id,
          });

          // A comment can only receive one private reply; break to prevent duplicate jobId collisions
          break;
        }
      }
    } catch (err) {
      log.error("Unexpected error processing comment", { err, commentId: comment.comment_id });
      // Transient failure — release dedup so future deliveries can reprocess
      await redis.del(`seen:comment:${comment.comment_id}`).catch(() => {});
    }
  }
}

/**
 * Checks for active interaction sessions in Redis or Supabase and enqueues
 * DM responses / quick reply clicks to SEND_QUEUE.
 */
export async function handleAndEnqueueInteractions(
  interactions: ParsedDmInteraction[],
  sendQueue: Queue<SendQueueMessage>,
  redis: Redis,
  env: NodeJS.ProcessEnv
): Promise<void> {
  if (interactions.length === 0) return;

  for (const interaction of interactions) {
    try {
      const sessionKey = `session:interaction:${interaction.sender_ig_scoped_id}`;
      let campaignId: string | null = null;

      // 1. Fast path: Redis pointer check (~0.5ms). The pointer holds
      // { campaign_id } (written by the consumer on every persist); legacy
      // full-session JSON also parses since it carries campaign_id.
      const cachedSessionStr = await redis.get(sessionKey);
      if (cachedSessionStr) {
        try {
          const cachedSession = JSON.parse(cachedSessionStr);
          campaignId = cachedSession.campaign_id;
        } catch {
          await redis.del(sessionKey).catch(() => {});
        }
      }

      // 2. Slow path: Supabase DB lookup if cache missed
      if (!campaignId) {
        const supabase = getSupabase(env);
        const { data: dbSession } = await supabase
          .from("interaction_sessions")
          .select("id, campaign_id, user_id, current_step, collected_data, retry_count, expires_at")
          .eq("recipient_ig_scoped_id", interaction.sender_ig_scoped_id)
          .gt("expires_at", new Date().toISOString())
          .neq("current_step", "completed")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (dbSession) {
          campaignId = dbSession.campaign_id;
          const remainingSec = Math.max(
            60,
            Math.floor((new Date(dbSession.expires_at).getTime() - Date.now()) / 1000)
          );
          await redis.set(sessionKey, JSON.stringify({ campaign_id: dbSession.campaign_id }), "EX", remainingSec);
        }
      }

      if (!campaignId) {
        log.debug("Ignored DM interaction — no active session", {
          senderId: interaction.sender_ig_scoped_id,
          messageId: interaction.message_id,
        });
        continue;
      }

      // Enqueue interaction to SEND_QUEUE
      const queueMessage: SendQueueMessage = {
        type: "dm_interaction",
        campaign_id: campaignId,
        recipient_ig_scoped_id: interaction.sender_ig_scoped_id,
        comment_text: interaction.text,
        quick_reply_payload: interaction.quick_reply_payload,
        enqueued_at: new Date().toISOString(),
      };

      await sendQueue.add("dm-interaction", queueMessage, {
        jobId: `dm-${interaction.message_id}`,
        removeOnComplete: 500,
        removeOnFail: 1000,
        attempts: SEND_JOB_MAX_ATTEMPTS,
        backoff: { type: "exponential", delay: 10000 },
      });

      log.debug("Enqueued DM interaction job", {
        campaignId,
        senderId: interaction.sender_ig_scoped_id,
        messageId: interaction.message_id,
      });
    } catch (err) {
      log.error("Failed to handle DM interaction", {
        err,
        senderId: interaction.sender_ig_scoped_id,
        messageId: interaction.message_id,
      });
    }
  }
}

/**
 * Loads active global story campaigns (all_stories, story_mention) for an Instagram business account.
 * Uses Redis Cache-Aside (120s TTL) with singleflight mutex.
 */
async function loadStoryCampaignsForAccount(
  supabase: Supabase,
  redis: Redis,
  igBusinessAccountId: string
): Promise<ActiveCampaign[] | null> {
  const cacheKey = `cache:campaigns:story:${igBusinessAccountId}`;

  const cached = await readCachedCampaigns(redis, cacheKey);
  if (cached !== null) {
    return cached;
  }

  const lockKey = `lock:campaigns:story:${igBusinessAccountId}`;
  const acquired = await redis.set(lockKey, "1", "EX", 5, "NX");

  if (!acquired) {
    for (let attempt = 0; attempt < CACHE_WAIT_ATTEMPTS; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, CACHE_WAIT_MS));
      const retry = await readCachedCampaigns(redis, cacheKey);
      if (retry !== null) {
        return retry;
      }
    }
    return null;
  }

  try {
    const { data, error: campaignsError } = await supabase
      .from("campaigns")
      .select("*, instagram_accounts!inner(connection_status, ig_business_account_id)")
      .in("trigger_type", ["all_stories", "story_mention"])
      .eq("status", "active")
      .eq("instagram_accounts.connection_status", "connected")
      .eq("instagram_accounts.ig_business_account_id", igBusinessAccountId);

    if (campaignsError) {
      log.error("Failed to query story campaigns from Postgres", {
        err: campaignsError,
        igBusinessAccountId,
      });
      return [];
    }

    const campaigns: ActiveCampaign[] = (data || []).map((row) => ({
      ...row,
      instagram_accounts: { connection_status: row.instagram_accounts.connection_status },
    }));

    await redis.set(cacheKey, JSON.stringify(campaigns), "EX", 120);
    return campaigns;
  } finally {
    await redis.del(lockKey).catch(() => {});
  }
}

/**
 * Matches incoming Instagram Story replies and Story mentions against active campaigns
 * and enqueues send jobs to BullMQ SEND_QUEUE.
 */
export async function matchAndEnqueueStoryInteractions(
  interactions: ParsedStoryInteraction[],
  sendQueue: Queue<SendQueueMessage>,
  redis: Redis,
  env: NodeJS.ProcessEnv
): Promise<void> {
  if (interactions.length === 0) return;

  const supabase = getSupabase(env);

  for (const interaction of interactions) {
    const recipientBusinessId = interaction.recipient_ig_business_id;
    let targetCampaign: ActiveCampaign | null = null;

    // 1. If specific story ID exists, check for specific story campaign first
    if (interaction.story_id) {
      const specificCampaigns = await loadCampaignsForMedia(supabase, redis, interaction.story_id);
      if (specificCampaigns && specificCampaigns.length > 0) {
        const text = interaction.text || "";
        targetCampaign =
          specificCampaigns.find((c) => commentMatchesKeyword(text, c.trigger_keyword)) ||
          specificCampaigns.find((c) => Boolean(c.match_all_comments)) ||
          null;
      }
    }

    // 2. If no specific story campaign matched, check global story campaigns for account
    if (!targetCampaign && recipientBusinessId) {
      const globalCampaigns = await loadStoryCampaignsForAccount(supabase, redis, recipientBusinessId);
      if (globalCampaigns && globalCampaigns.length > 0) {
        if (interaction.is_story_mention) {
          targetCampaign = globalCampaigns.find((c) => c.trigger_type === "story_mention") || null;
        } else {
          const text = interaction.text || "";
          targetCampaign =
            globalCampaigns.find(
              (c) => c.trigger_type === "all_stories" && commentMatchesKeyword(text, c.trigger_keyword)
            ) ||
            globalCampaigns.find(
              (c) => c.trigger_type === "all_stories" && Boolean(c.match_all_comments)
            ) ||
            null;
        }
      }
    }

    if (!targetCampaign) {
      log.info("Story interaction ignored — no matching campaign", {
        storyId: interaction.story_id,
        isMention: interaction.is_story_mention,
        senderId: interaction.sender_ig_scoped_id,
        text: interaction.text,
      });
      continue;
    }

    // 3. 24-hour Recipient Anti-Spam Cooldown
    const cooldownKey = `cooldown:story:${targetCampaign.id}:${interaction.sender_ig_scoped_id}`;
    const acquired = await redis.set(cooldownKey, interaction.message_id, "EX", 86400, "NX");
    if (!acquired) {
      log.info("Story interaction skipped — 24h recipient cooldown active", {
        campaignId: targetCampaign.id,
        recipient: interaction.sender_ig_scoped_id,
      });
      continue;
    }

    try {
      const queueMessage: SendQueueMessage = {
        type: "comment_trigger",
        trigger_type: (targetCampaign.trigger_type as TriggerType) || "story",
        campaign_id: targetCampaign.id,
        recipient_ig_scoped_id: interaction.sender_ig_scoped_id,
        media_id: interaction.story_id || "ALL_STORIES",
        story_id: interaction.story_id,
        comment_text: interaction.text || (interaction.is_story_mention ? "STORY_MENTION" : ""),
        enqueued_at: new Date().toISOString(),
      };

      await sendQueue.add("send-story-dm", queueMessage, {
        jobId: `story-${interaction.message_id}`,
        removeOnComplete: 500,
        removeOnFail: 1000,
        attempts: SEND_JOB_MAX_ATTEMPTS,
        backoff: { type: "exponential", delay: 10000 },
      });

      log.info("Story interaction matched and enqueued", {
        campaignId: targetCampaign.id,
        triggerType: targetCampaign.trigger_type,
        senderId: interaction.sender_ig_scoped_id,
        messageId: interaction.message_id,
      });
    } catch (err) {
      log.error("Failed to enqueue story send job", {
        err,
        campaignId: targetCampaign.id,
        messageId: interaction.message_id,
      });
      await redis.del(cooldownKey).catch(() => {});
    }
  }
}

