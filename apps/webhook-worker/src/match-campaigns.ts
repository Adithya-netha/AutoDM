import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import { commentMatchesKeyword } from "@AutoDM/shared/src/keyword";
import type { ParsedComment } from "./parse-comment";
import type { SendQueueMessage } from "@AutoDM/shared/src/types";

export interface Env {
  META_APP_SECRET: string;
  META_WEBHOOK_VERIFY_TOKEN: string;
  SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SEND_QUEUE: any; // Queue binding
  DEBUG_LOGS?: string;
  DEBUG?: string;
}

/**
 * Idempotently processes comments by checking webhook_events,
 * finding matching active campaigns, and enqueueing to SEND_QUEUE.
 */
export async function matchAndEnqueueComments(
  comments: ParsedComment[],
  env: Env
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
      // 1. Idempotency check via webhook_events
      const { error: insertError } = await supabase
        .from("webhook_events")
        .insert({
          source: "meta",
          external_id: comment.comment_id,
        });

      if (insertError) {
        // Unique violation means we already processed this comment.
        if (insertError.code === "23505" || insertError.message.includes("duplicate key")) {
          // Log removed to prevent noisy webhook logs on retries
          continue;
        }
        // Log other errors but continue processing best-effort
        console.error("Error inserting webhook_event:", insertError);
        continue;
      }

      // 2. Query active campaigns for this media_id
      const { data: campaigns, error: campaignsError } = await supabase
        .from("campaigns")
        .select("*")
        .eq("trigger_post_id", comment.media_id)
        .eq("status", "active");

      if (campaignsError) {
        console.error("Error fetching campaigns:", campaignsError);
        continue;
      }

      let matchedAny = false;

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

            await env.SEND_QUEUE.send(message);
            const isDebug = env.DEBUG_LOGS === "true" || env.DEBUG === "true";
            if (isDebug) {
              console.log(`Enqueued message for campaign ${campaign.id}, comment ${comment.comment_id}`);
            }
            matchedAny = true;
          }
        }
      }

      // 5. Mark processed (optional per spec, but good for completeness)
      await supabase
        .from("webhook_events")
        .update({ processed_at: new Date().toISOString() })
        .eq("source", "meta")
        .eq("external_id", comment.comment_id);

    } catch (err) {
      console.error(`Unexpected error processing comment ${comment.comment_id}:`, err);
      // continue to next comment
    }
  }
}
