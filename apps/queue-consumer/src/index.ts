import { createClient } from "@supabase/supabase-js";
import type { Database } from "@AutoDM/db";
import { createThrottles } from "./throttle";
import { processMessage } from "./process-message";
import { Worker, Job } from "bullmq";
import dotenv from "dotenv";
import IORedis from "ioredis";

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("CRITICAL: Missing required environment variables (SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).");
  process.exit(1);
}

const supabase = createClient<Database>(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const redisConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });

const throttles = createThrottles({
  redisClient: redisConnection,
  commenterWindowSeconds: process.env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS ? parseInt(process.env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS) : 86400,
  accountPerHour: process.env.THROTTLE_ACCOUNT_PER_HOUR ? parseInt(process.env.THROTTLE_ACCOUNT_PER_HOUR) : 750,
});

const worker = new Worker(
  "SEND_QUEUE",
  async (job: Job) => {
    await processMessage(job, process.env as any, supabase, throttles, redisConnection);
  },
  { connection: redisConnection }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed successfully`);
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

console.log("Queue Consumer Worker started successfully.");

// ==========================================
// BACKGROUND SYNC JOB (Runs every 5 minutes)
// ==========================================
const syncStatsToSupabase = async () => {
  try {
    console.log("[Sync] Running 5-minute Redis -> Supabase sync...");
    
    // 1. Sync Campaign Stats
    const campaignKeys = await redisConnection.keys("stats:campaign_dms:*");
    if (campaignKeys.length > 0) {
      const campaignUpdates = [];
      for (const key of campaignKeys) {
        const campaignId = key.split(":")[2];
        const count = await redisConnection.getdel(key);
        if (count) {
          campaignUpdates.push({ id: campaignId, increment: parseInt(count, 10) });
        }
      }
      if (campaignUpdates.length > 0) {
        const { error } = await supabase.rpc("bulk_update_campaign_stats", { campaign_updates: campaignUpdates });
        if (error) console.error("[Sync] Failed to update campaign stats:", error);
        else console.log(`[Sync] Synced ${campaignUpdates.length} campaigns.`);
      }
    }

    // 2. Sync Subscription/User Monthly Stats
    const userMonthKeys = await redisConnection.keys("stats:user_month_dms:*");
    if (userMonthKeys.length > 0) {
      const subUpdates = [];
      for (const key of userMonthKeys) {
        const userId = key.split(":")[2]; // user_month_dms:userId:monthKey -> index 2 is userId
        const count = await redisConnection.getdel(key);
        if (count) {
          subUpdates.push({ user_id: userId, increment: parseInt(count, 10) });
        }
      }
      if (subUpdates.length > 0) {
        const { error } = await supabase.rpc("bulk_update_subscription_stats", { subscription_updates: subUpdates });
        if (error) console.error("[Sync] Failed to update subscription stats:", error);
        else console.log(`[Sync] Synced ${subUpdates.length} users.`);
      }
    }
  } catch (err) {
    console.error("[Sync] Error running Redis sync job:", err);
  }
};

// Every 5 minutes
const syncInterval = setInterval(syncStatsToSupabase, 5 * 60 * 1000);

// Graceful shutdown
const shutdown = async () => {
  console.log('Shutting down queue consumer...');
  clearInterval(syncInterval);
  await worker.close();
  await redisConnection.quit();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
