import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import { commentMatchesKeyword, type SendQueueMessage } from "@AutoDM/shared";
import type { ParsedComment } from "./parse-comment";
import type { Queue } from "bullmq";
import type Redis from "ioredis";

// Module-level singleton Supabase client
let cachedSupabase: ReturnType<typeof createClient<Database>> | null = null;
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

/** Reads cached campaigns for a media id; returns null on cache miss. */
async function readCachedCampaigns(redis: Redis, cacheKey: string): Promise<any[] | null> {
  const cached = await redis.get(cacheKey);
  if (cached === null) return null;
  try {
    const parsed = JSON.parse(cached);
    return Array.isArray(parsed) ? parsed : [];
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
  supabase: ReturnType<typeof createClient<Database>>,
  redis: Redis,
  mediaId: string
): Promise<any[] | null> {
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
      console.error("Error fetching campaigns:", campaignsError);
      throw new Error(campaignsError.message);
    }

    const campaigns = data || [];
    // Cache active campaigns for 5 minutes (300s), or empty results for 60s
    const ttl = campaigns.length > 0 ? 300 : 60;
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

  for (let i = 0; i < comments.length; i++) {
    const comment = comments[i];
    const isNew = dedupResults && dedupResults[i] && dedupResults[i][1] === "OK";

    if (!isNew) {
      // Already seen / processed
      continue;
    }

    try {
      const campaigns = await loadCampaignsForMedia(supabase, redis, comment.media_id);

      if (campaigns === null) {
        // Could not determine campaign state (lock contention timeout).
        // Release dedup so this comment can be reprocessed later instead of being lost.
        await redis.del(`seen:comment:${comment.comment_id}`).catch(() => {});
        continue;
      }

      // 2. Match trigger keyword & enqueue
      for (const campaign of campaigns) {
        if (commentMatchesKeyword(comment.text, campaign.trigger_keyword)) {
          const message: SendQueueMessage = {
            campaign_id: campaign.id,
            recipient_ig_scoped_id: comment.commenter_ig_scoped_id,
            comment_id: comment.comment_id,
            media_id: comment.media_id,
            comment_text: comment.text,
            enqueued_at: new Date().toISOString(),
          };

          try {
            await sendQueue.add("send-reply", message, {
              jobId: `comment-${comment.comment_id}`, // BullMQ-level deduplication
              removeOnComplete: true,
              removeOnFail: 1000,
            });
          } catch (enqueueErr) {
            // Roll back dedup so the comment isn't silently lost
            await redis.del(`seen:comment:${comment.comment_id}`).catch(() => {});
            throw enqueueErr;
          }

          if (env.DEBUG_LOGS === "true" || env.DEBUG === "true") {
            console.log(`[Webhook] Enqueued job for Campaign ${campaign.id}, comment ${comment.comment_id}`);
          }
        }
      }
    } catch (err) {
      console.error(`Unexpected error processing comment ${comment.comment_id}:`, err);
      // Transient failure — release dedup so future deliveries can reprocess
      await redis.del(`seen:comment:${comment.comment_id}`).catch(() => {});
    }
  }
}

