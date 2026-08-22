import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import { createThrottles } from "./throttle";
import { processMessage } from "./process-message";
import { Worker, type Job } from "bullmq";
import dotenv from "dotenv";
import IORedis from "ioredis";

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
const QUEUE_CONCURRENCY = parseInt(process.env.QUEUE_CONCURRENCY || "50", 10);

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("CRITICAL: Missing required environment variables (SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).");
  process.exit(1);
}

const supabase = createClient<Database>(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

// 1. Dedicated BullMQ connection (dequeue + lock heartbeat only)
const bullmqConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
bullmqConnection.on("error", (err) => console.error("[Queue Consumer] BullMQ Redis Error:", err.message));

// 2. Dedicated Stats & Application Redis connection (throttles, dirty sets, cache-aside)
const statsConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
statsConnection.on("error", (err) => console.error("[Queue Consumer] Stats Redis Error:", err.message));

const throttles = createThrottles({
  redisClient: statsConnection,
  commenterWindowSeconds: process.env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS
    ? parseInt(process.env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS, 10)
    : 86400,
  accountPerHour: process.env.THROTTLE_ACCOUNT_PER_HOUR
    ? parseInt(process.env.THROTTLE_ACCOUNT_PER_HOUR, 10)
    : 600, // Soft cap at 600/hr (Meta hard cap is 750/hr)
});

const worker = new Worker(
  "SEND_QUEUE",
  async (job: Job) => {
    await processMessage(job, process.env as any, supabase, throttles, statsConnection);
  },
  {
    connection: bullmqConnection,
    concurrency: QUEUE_CONCURRENCY,
    lockDuration: 60000, // 60s lock to prevent false stalls during slow Meta API responses
  }
);

worker.on("completed", (job) => {
  if (process.env.DEBUG_LOGS === "true") {
    console.log(`Job ${job.id} completed successfully`);
  }
});

worker.on("stalled", (jobId, prev) => {
  console.warn(`[Queue] Job ${jobId} stalled in state ${prev}. Lock may have expired due to high latency.`);
});

worker.on("failed", async (job, err) => {
  console.error(`Job ${job?.id} failed with error:`, err);

  if (job && job.attemptsMade >= 5) {
    console.log(`[DLQ] Job ${job.id} exhausted retries. Writing to dead_letters.`);
    try {
      await supabase.from("dead_letters").insert({
        queue_name: "SEND_QUEUE",
        payload: job.data as any,
        error: err.message || "Exhausted retries",
      });
    } catch (dbErr) {
      console.error("[DLQ] Failed to write dead letter:", dbErr);
    }
  }
});

console.log(`Queue Consumer Worker started successfully with concurrency=${QUEUE_CONCURRENCY}.`);

// =========================================================================
// BACKGROUND LOSSLESS STATS SYNC (Dirty-set SPOP -> GET -> RPC -> DECRBY)
// =========================================================================
const syncStatsToSupabase = async () => {
  try {
    // 1. Sync Campaign Stats from dirty:campaigns set
    const dirtyCampaignIds = await statsConnection.spop("dirty:campaigns", 100);
    if (dirtyCampaignIds && dirtyCampaignIds.length > 0) {
      const campaignUpdates: { id: string; increment: number }[] = [];

      for (const campaignId of dirtyCampaignIds) {
        const countStr = await statsConnection.get(`stats:campaign_dms:${campaignId}`);
        const count = countStr ? parseInt(countStr, 10) : 0;
        if (count > 0) {
          campaignUpdates.push({ id: campaignId, increment: count });
        }
      }

      if (campaignUpdates.length > 0) {
        const { error } = await supabase.rpc("bulk_update_campaign_stats", {
          campaign_updates: campaignUpdates as any,
        });

        if (error) {
          console.error("[Sync] Failed to update campaign stats in Supabase:", error);
          // Restore dirty ids on failure
          await statsConnection.sadd("dirty:campaigns", ...dirtyCampaignIds);
        } else {
          // Lossless DECRBY by the exact synced amount. If the decrement fails
          // mid-loop, re-mark all as dirty so the next cycle retries instead of
          // leaving counters stranded in Redis forever.
          try {
            for (const update of campaignUpdates) {
              await statsConnection.decrby(`stats:campaign_dms:${update.id}`, update.increment);
            }
            if (process.env.DEBUG_LOGS === "true") {
              console.log(`[Sync] Synced ${campaignUpdates.length} campaign stats.`);
            }
          } catch (decrErr) {
            console.error("[Sync] DECRBY failed after RPC — re-marking dirty:", decrErr);
            await statsConnection.sadd("dirty:campaigns", ...campaignUpdates.map((u) => u.id)).catch(() => {});
          }
        }
      }
    }

    // 2. Sync Subscription/User Monthly Stats from dirty:users set
    const dirtyUserMonthKeys = await statsConnection.spop("dirty:users", 100);
    if (dirtyUserMonthKeys && dirtyUserMonthKeys.length > 0) {
      const subUpdates: { user_id: string; increment: number; raw_key: string }[] = [];

      for (const key of dirtyUserMonthKeys) {
        const userId = key.split(":")[0];
        const countStr = await statsConnection.get(`stats:user_month_dms:${key}`);
        const count = countStr ? parseInt(countStr, 10) : 0;
        if (count > 0 && userId) {
          subUpdates.push({ user_id: userId, increment: count, raw_key: key });
        }
      }

      if (subUpdates.length > 0) {
        const { error } = await supabase.rpc("bulk_update_subscription_stats", {
          subscription_updates: subUpdates.map((s) => ({ user_id: s.user_id, increment: s.increment })) as any,
        });

        if (error) {
          console.error("[Sync] Failed to update subscription stats in Supabase:", error);
          // Restore dirty keys on failure
          await statsConnection.sadd("dirty:users", ...dirtyUserMonthKeys);
        } else {
          // Lossless DECRBY by the exact synced amount (same recovery strategy)
          try {
            for (const item of subUpdates) {
              await statsConnection.decrby(`stats:user_month_dms:${item.raw_key}`, item.increment);
            }
            if (process.env.DEBUG_LOGS === "true") {
              console.log(`[Sync] Synced ${subUpdates.length} user month stats.`);
            }
          } catch (decrErr) {
            console.error("[Sync] DECRBY failed after RPC — re-marking dirty:", decrErr);
            await statsConnection.sadd("dirty:users", ...subUpdates.map((s) => s.raw_key)).catch(() => {});
          }
        }
      }
    }
  } catch (err) {
    console.error("[Sync] Error running Redis -> Supabase sync job:", err);
  }
};

// Sync every 5 minutes
const syncInterval = setInterval(syncStatsToSupabase, 5 * 60 * 1000);

// Graceful shutdown
let isShuttingDown = false;
const shutdown = async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log("Shutting down queue consumer...");
  clearInterval(syncInterval);
  try {
    await worker.close();
    await bullmqConnection.quit();
    await statsConnection.quit();
  } catch (err) {
    console.error("[Shutdown] Error while closing connections:", err);
  }
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

// Crash loudly on unrecoverable errors so the container orchestrator restarts us.
process.on("uncaughtException", (err) => {
  console.error("[Fatal] Uncaught exception:", err);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  console.error("[Fatal] Unhandled promise rejection:", reason);
  process.exit(1);
});

