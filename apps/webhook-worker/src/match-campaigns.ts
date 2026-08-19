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

/**
 * Idempotently processes comments by checking Redis in-memory deduplication,
 * finding matching active campaigns with cache-stampede protection, and enqueueing to BullMQ.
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
      // 2. Query active campaigns for this media_id with Cache-Aside + Stampede Mutex
      const cacheKey = `cache:campaigns:${comment.media_id}`;
      let campaigns: any[] = [];

      const cached = await redis.get(cacheKey);
      if (cached !== null) {
        try {
          campaigns = JSON.parse(cached);
        } catch {
          campaigns = [];
        }
      } else {
        // Cache miss: Acquire singleflight mutex lock to prevent thundering herd on Postgres
        const lockKey = `lock:campaigns:${comment.media_id}`;
        const acquired = await redis.set(lockKey, "1", "EX", 5, "NX");

        if (!acquired) {
          // Another worker is populating cache, wait 50ms and retry from cache
          await new Promise((resolve) => setTimeout(resolve, 50));
          const retryCached = await redis.get(cacheKey);
          if (retryCached !== null) {
            try {
              campaigns = JSON.parse(retryCached);
            } catch {
              campaigns = [];
            }
          }
        } else {
          try {
            // Winner: Query Supabase once for active campaigns on this post
            const { data, error: campaignsError } = await supabase
              .from("campaigns")
              .select("*, instagram_accounts!inner(connection_status)")
              .eq("trigger_post_id", comment.media_id)
              .eq("status", "active")
              .eq("instagram_accounts.connection_status", "connected");

            if (campaignsError) {
              console.error("Error fetching campaigns:", campaignsError);
              continue;
            }

            campaigns = data || [];
            // Cache active campaigns for 5 minutes (300s), or empty results for 60s
            const ttl = campaigns.length > 0 ? 300 : 60;
            await redis.set(cacheKey, JSON.stringify(campaigns), "EX", ttl);
          } finally {
            await redis.del(lockKey).catch(() => {});
          }
        }
      }

      // 3. Match trigger keyword
      if (campaigns && campaigns.length > 0) {
        for (const campaign of campaigns) {
          if (commentMatchesKeyword(comment.text, campaign.trigger_keyword)) {
            // 4. Enqueue to SEND_QUEUE
            const message: SendQueueMessage = {
              campaign_id: campaign.id,
              recipient_ig_scoped_id: comment.commenter_ig_scoped_id,
              comment_id: comment.comment_id,
              media_id: comment.media_id,
              comment_text: comment.text,
              enqueued_at: new Date().toISOString(),
            };

            await sendQueue.add("send-reply", message, {
              jobId: `comment-${comment.comment_id}`, // BullMQ-level deduplication
              removeOnComplete: true,
              removeOnFail: 1000,
            });

            if (env.DEBUG_LOGS === "true" || env.DEBUG === "true") {
              console.log(`[Webhook] Enqueued job for Campaign ${campaign.id}, comment ${comment.comment_id}`);
            }
          }
        }
      }
    } catch (err) {
      console.error(`Unexpected error processing comment ${comment.comment_id}:`, err);
    }
  }
}

