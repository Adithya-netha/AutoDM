import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import { createThrottles } from "./throttle";
import { processMessage } from "./process-message";
import { processDeadLetter } from "./dead-letter";

export interface Env {
  // Define environment variable types
  NEXT_PUBLIC_SUPABASE_URL: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;
  META_APP_ID: string;
  META_APP_SECRET: string;
  INSTAGRAM_API_VERSION: string;
  THROTTLE_PER_COMMENTER_WINDOW_SECONDS?: string;
  THROTTLE_ACCOUNT_PER_HOUR?: string;
}

export default {
  async queue(
    batch: MessageBatch<any>,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    // 0. Environment Validation
    if (!env.META_APP_SECRET || !env.SUPABASE_SERVICE_ROLE_KEY || !env.UPSTASH_REDIS_REST_TOKEN) {
      const errorMsg = "CRITICAL: Missing required environment variables (META_APP_SECRET, SUPABASE_SERVICE_ROLE_KEY, or UPSTASH_REDIS_REST_TOKEN).";
      console.error(errorMsg);
      // Throwing an error ensures the batch is not silently acked and can be retried or DLQ'd
      throw new Error(errorMsg);
    }

    // Determine the queue name to decide which handler to use
    if (batch.queue === "autodm-send-dlq") {
      for (const message of batch.messages) {
        await processDeadLetter(message, env, batch.queue);
      }
    } else {
      const supabase = createClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL,
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );
      
      const throttles = createThrottles({
        upstashRestUrl: env.UPSTASH_REDIS_REST_URL,
        upstashRestToken: env.UPSTASH_REDIS_REST_TOKEN,
        commenterWindowSeconds: env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS ? parseInt(env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS) : 86400,
        accountPerHour: env.THROTTLE_ACCOUNT_PER_HOUR ? parseInt(env.THROTTLE_ACCOUNT_PER_HOUR) : 100,
      });

      // Primary queue processing
      for (const message of batch.messages) {
        await processMessage(message, env, supabase, throttles);
      }
    }
  },
};
