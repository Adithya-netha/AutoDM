import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import { commentMatchesKeyword } from "@AutoDM/shared";
import type { ParsedComment } from "./parse-comment";
import type { SendQueueMessage } from "@AutoDM/shared";
import { Queue } from "bullmq";
import type Redis from "ioredis";

/**
 * Idempotently processes comments by checking Redis in-memory deduplication,
 * finding matching active campaigns, and enqueueing to SEND_QUEUE via BullMQ.
 * Eliminates all DB writes for duplicate webhook deliveries.
 */
export async function matchAndEnqueueComments(
  comments: ParsedComment[],
  sendQueue: Queue,
  redis: Redis,
  env: NodeJS.ProcessEnv
): Promise<void> {
  if (comments.length === 0) return;

  const supabaseUrl = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    console.error("Missing Supabase URL or Service Role Key in Env");
    return;
  }

  // Use service role client bypassing RLS
  const supabase = createClient<Database>(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  for (const comment of comments) {
    try {
      // 1. Fast in-memory deduplication via Redis (24-hour TTL) - 0 DB writes!
      const isNew = await redis.set(`seen:comment:${comment.comment_id}`, "1", "EX", 86400, "NX");
      if (!isNew) {
        // Already processed this comment within 24 hours
        continue;
      }

      // 2. Query active campaigns for this media_id with Redis Cache-Aside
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
        // Cache miss: Query Supabase once
        const { data, error: campaignsError } = await supabase
          .from("campaigns")
          .select("*")
          .eq("trigger_post_id", comment.media_id)
          .eq("status", "active");

        if (campaignsError) {
          console.error("Error fetching campaigns:", campaignsError);
          continue;
        }

        campaigns = data || [];
        // Cache active campaigns for 5 minutes (300s), or empty results for 60s
        const ttl = campaigns.length > 0 ? 300 : 60;
        await redis.set(cacheKey, JSON.stringify(campaigns), "EX", ttl);
      }

      // 3. Match keyword
      if (campaigns && campaigns.length > 0) {
        for (const campaign of campaigns) {
          if (commentMatchesKeyword(comment.text, campaign.trigger_keyword)) {
            // 4. Enqueue SEND_QUEUE
            const message: SendQueueMessage = {
              campaign_id: campaign.id,
              recipient_ig_scoped_id: comment.commenter_ig_scoped_id,
              comment_id: comment.comment_id,
              media_id: comment.media_id,
              comment_text: comment.text,
              enqueued_at: new Date().toISOString()
            };

            await sendQueue.add("send-reply", message, {
              jobId: `comment-${comment.comment_id}`, // Further BullMQ level idempotency
              removeOnComplete: true,
              removeOnFail: 1000 // Keep last 1000 failed jobs for inspection
            });
            
            const isDebug = env.DEBUG_LOGS === "true" || env.DEBUG === "true";
            if (isDebug) {
              console.log(`Enqueued message for campaign ${campaign.id}, comment ${comment.comment_id}`);
            }
          }
        }
      }

    } catch (err) {
      console.error(`Unexpected error processing comment ${comment.comment_id}:`, err);
    }
  }
}
