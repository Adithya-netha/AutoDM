import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "@AutoDM/db";
import { createLogger, type SendQueueMessage, type PaymentQueueMessage } from "@AutoDM/shared";
import { createThrottles } from "./throttle";
import { processMessage } from "./process-message";
import { processPayment } from "./process-payment";
import { refreshExpiringTokens } from "./token-refresh";
import { Worker, Queue, type Job } from "bullmq";
import dotenv from "dotenv";
import IORedis from "ioredis";

dotenv.config();

const log = createLogger("Queue");

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
if (!process.env.REDIS_URL && process.env.NODE_ENV === "production") {
  log.error("CRITICAL: REDIS_URL is not set in production — refusing insecure localhost fallback");
  process.exit(1);
}
const QUEUE_CONCURRENCY = parseInt(process.env.QUEUE_CONCURRENCY || "50", 10);

/**
 * Expected total BullMQ attempts per job before it is written to dead_letters.
 * The authoritative value travels with each job (set by the producer);
 * this fallback covers legacy jobs enqueued before retries existed.
 * NOTE: jobs delayed via DelayedError (Meta rate limits / throttles) do NOT
 * consume attempts — only genuine thrown errors do.
 */
const DEFAULT_QUEUE_MAX_ATTEMPTS = (() => {
  const parsed = parseInt(process.env.QUEUE_MAX_ATTEMPTS || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 6;
})();

/** Port for the container health endpoint (0 disables it). */
const HEALTH_PORT = (() => {
  const parsed = parseInt(process.env.HEALTH_PORT || "", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 3002;
})();

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  log.error("CRITICAL: Missing required environment variables (SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY)");
  process.exit(1);
}

const supabase = createClient<Database>(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

// 1. Dedicated BullMQ connection (dequeue + lock heartbeat only)
const bullmqConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
bullmqConnection.on("error", (err) => log.error("BullMQ Redis error", { err }));

// 2. Dedicated Stats & Application Redis connection (throttles, dirty sets, cache-aside)
const statsConnection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
statsConnection.on("error", (err) => log.error("Stats Redis error", { err }));

const throttles = createThrottles({
  redisClient: statsConnection,
  commenterWindowSeconds: process.env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS
    ? parseInt(process.env.THROTTLE_PER_COMMENTER_WINDOW_SECONDS, 10)
    : 86400,
  accountPerHour: process.env.THROTTLE_ACCOUNT_PER_HOUR
    ? parseInt(process.env.THROTTLE_ACCOUNT_PER_HOUR, 10)
    : 600, // Soft cap at 600/hr (Meta hard cap is 750/hr)
});

const worker = new Worker<SendQueueMessage>(
  "SEND_QUEUE",
  async (job: Job<SendQueueMessage>) => {
    await processMessage(job, process.env, supabase, throttles, statsConnection);
  },
  {
    connection: bullmqConnection,
    concurrency: QUEUE_CONCURRENCY,
    lockDuration: 60000, // 60s lock to prevent false stalls during slow Meta API responses
  }
);

// Workers and Queues are EventEmitters — an unhandled 'error' event crashes
// the process without context. Log loudly instead and let the orchestrator
// decide via explicit exit paths.
worker.on("error", (err) => log.error("Worker error", { err }));

worker.on("completed", (job) => {
  log.debug("Job completed", { jobId: job.id });
});

worker.on("stalled", (jobId, prev) => {
  log.warn("Job stalled — lock may have expired under high latency", { jobId, previousState: prev });
});

// =========================================================================
// PAYMENT FULFILLMENT QUEUE (BullMQ — Cashfree / Dodo payment webhooks)
// =========================================================================
const paymentWorker = new Worker<PaymentQueueMessage>(
  "PAYMENT_QUEUE",
  async (job: Job<PaymentQueueMessage>) => {
    await processPayment(job, supabase, statsConnection);
  },
  {
    connection: bullmqConnection,
    concurrency: 5,
    lockDuration: 30000,
    // Transient DB/Cashfree failures retry with backoff instead of dropping money.
    limiter: { max: 20, duration: 1000 },
  }
);

paymentWorker.on("error", (err) => log.error("Payment worker error", { err }));
paymentWorker.on("completed", (job) => {
  log.info("Payment fulfillment completed", { jobId: job.id, userId: job.data.userId, paymentId: job.data.paymentId });
});
paymentWorker.on("failed", async (job, err) => {
  log.error("Payment fulfillment failed", { jobId: job?.id, userId: job?.data.userId, err });
  // Mirror SEND_QUEUE behavior: persist exhausted payment jobs for manual replay.
  const maxAttempts = job?.opts?.attempts ?? DEFAULT_QUEUE_MAX_ATTEMPTS;
  const isFinalAttempt = (job?.attemptsMade ?? 0) >= maxAttempts - 1;
  if (job && isFinalAttempt) {
    try {
      await supabase.from("dead_letters").insert({
        queue_name: "PAYMENT_QUEUE",
        payload: job.data as unknown as Json,
        error: err.message || "Exhausted payment retries",
      });
    } catch (dbErr) {
      log.error("Failed to write payment dead letter", { err: dbErr, jobId: job.id });
    }
  }
});

// =========================================================================
// DAILY IG TOKEN AUTO-REFRESH (BullMQ repeatable job — Redis-coordinated,
// so exactly one instance fires per schedule even with multiple replicas)
// =========================================================================
const maintenanceQueue = new Queue("MAINTENANCE_QUEUE", { connection: bullmqConnection });

const maintenanceWorker = new Worker(
  "MAINTENANCE_QUEUE",
  async () => {
    const outcome = await refreshExpiringTokens(supabase, statsConnection, process.env);
    if (outcome.refreshed || outcome.markedReconnect || outcome.failed) {
      log.info("Token refresh run complete", {
        checked: outcome.checked,
        refreshed: outcome.refreshed,
        markedReconnect: outcome.markedReconnect,
        transientFailures: outcome.failed,
      });
    }
  },
  { connection: bullmqConnection, concurrency: 1 }
);

// Unhandled 'error' events crash Node EventEmitters — handle explicitly.
maintenanceWorker.on("error", (err) => log.error("Maintenance worker error", { err }));
maintenanceQueue.on("error", (err) => log.error("Maintenance queue error", { err }));

maintenanceWorker.on("failed", (job, err) => {
  log.error("Maintenance job failed", { jobId: job?.id ?? "?", err });
});

// Upsert is idempotent — safe to run on every boot and across replicas.
// Off-minute schedule avoids the top-of-hour API traffic spike.
const TOKEN_REFRESH_CRON = process.env.TOKEN_REFRESH_CRON || "17 4 * * *";
maintenanceQueue
  .upsertJobScheduler("refresh-ig-tokens", { pattern: TOKEN_REFRESH_CRON }, { name: "refresh-ig-tokens" })
  .then(() => {
    log.info("Daily token refresh scheduled", { cron: TOKEN_REFRESH_CRON });
  })
  .catch((err: unknown) => {
    log.error("Failed to schedule repeatable token-refresh job", { err });
  });

worker.on("failed", async (job, err) => {
  // BullMQ increments attemptsMade before this event fires; the final
  // failure of an N-attempt job reports attemptsMade === N - 1.
  const maxAttempts = job?.opts?.attempts ?? DEFAULT_QUEUE_MAX_ATTEMPTS;
  const isFinalAttempt = (job?.attemptsMade ?? 0) >= maxAttempts - 1;

  log.error("Send job failed", {
    jobId: job?.id,
    err,
    attempt: `${(job?.attemptsMade ?? 0) + 1}/${maxAttempts}`,
    willRetry: !isFinalAttempt,
  });

  if (job && isFinalAttempt) {
    log.warn("Job exhausted all retries — writing to dead_letters", { jobId: job.id });
    try {
      await supabase.from("dead_letters").insert({
        queue_name: "SEND_QUEUE",
        payload: job.data as unknown as Json,
        error: err.message || "Exhausted retries",
      });
    } catch (dbErr) {
      log.error("Failed to write dead letter", { err: dbErr, jobId: job.id });
    }
  }
});

log.info(`Queue consumer worker started with concurrency=${QUEUE_CONCURRENCY}, maxAttempts=${DEFAULT_QUEUE_MAX_ATTEMPTS}`);

// =========================================================================
// BACKGROUND LOSSLESS STATS SYNC (Dirty-set SPOP -> GET -> RPC -> DECRBY)
// =========================================================================
const syncStatsToSupabase = async () => {
  try {
    // 1. Sync Campaign Stats from dirty:campaigns set
    const dirtyCampaignIds = await statsConnection.spop("dirty:campaigns", 100);
    if (dirtyCampaignIds && dirtyCampaignIds.length > 0) {
      const keys = dirtyCampaignIds.map((id) => `stats:campaign_dms:${id}`);
      const counts = await statsConnection.mget(keys);
      const campaignUpdates: { id: string; increment: number }[] = [];

      for (let i = 0; i < dirtyCampaignIds.length; i++) {
        const countStr = counts[i];
        const count = countStr ? parseInt(countStr, 10) : 0;
        if (count > 0) {
          campaignUpdates.push({ id: dirtyCampaignIds[i], increment: count });
        }
      }

      if (campaignUpdates.length > 0) {
        const { error } = await supabase.rpc("bulk_update_campaign_stats", {
          campaign_updates: campaignUpdates as unknown as Json,
        });

        if (error) {
          log.error("Failed to update campaign stats in Supabase", { err: error, count: campaignUpdates.length });
          // Restore dirty ids on failure
          await statsConnection.sadd("dirty:campaigns", ...dirtyCampaignIds);
        } else {
          // Lossless pipelined DECRBY by the exact synced amount. If the pipeline fails,
          // re-mark all as dirty so the next cycle retries instead of leaving counters stranded.
          try {
            const decrPipeline = statsConnection.pipeline();
            for (const update of campaignUpdates) {
              decrPipeline.decrby(`stats:campaign_dms:${update.id}`, update.increment);
            }
            await decrPipeline.exec();
            log.debug("Campaign stats synced", { count: campaignUpdates.length });
          } catch (decrErr) {
            log.error("DECRBY failed after RPC — re-marking dirty", { err: decrErr });
            await statsConnection.sadd("dirty:campaigns", ...campaignUpdates.map((u) => u.id)).catch(() => {});
          }
        }
      }
    }

    // 2. Sync Subscription/User Monthly Stats from dirty:users set
    const dirtyUserMonthKeys = await statsConnection.spop("dirty:users", 100);
    if (dirtyUserMonthKeys && dirtyUserMonthKeys.length > 0) {
      const keys = dirtyUserMonthKeys.map((key) => `stats:user_month_dms:${key}`);
      const counts = await statsConnection.mget(keys);
      const subUpdates: { user_id: string; increment: number; raw_key: string }[] = [];

      for (let i = 0; i < dirtyUserMonthKeys.length; i++) {
        const rawKey = dirtyUserMonthKeys[i];
        const userId = rawKey.split(":")[0];
        const countStr = counts[i];
        const count = countStr ? parseInt(countStr, 10) : 0;
        if (count > 0 && userId) {
          subUpdates.push({ user_id: userId, increment: count, raw_key: rawKey });
        }
      }

      if (subUpdates.length > 0) {
        const { error } = await supabase.rpc("bulk_update_subscription_stats", {
          subscription_updates: subUpdates.map((s) => ({ user_id: s.user_id, increment: s.increment })) as unknown as Json,
        });

        if (error) {
          log.error("Failed to update subscription stats in Supabase", { err: error, count: subUpdates.length });
          // Restore dirty keys on failure
          await statsConnection.sadd("dirty:users", ...dirtyUserMonthKeys);
        } else {
          // Lossless pipelined DECRBY by the exact synced amount
          try {
            const decrPipeline = statsConnection.pipeline();
            for (const item of subUpdates) {
              decrPipeline.decrby(`stats:user_month_dms:${item.raw_key}`, item.increment);
            }
            await decrPipeline.exec();
            log.debug("User monthly stats synced", { count: subUpdates.length });
          } catch (decrErr) {
            log.error("DECRBY failed after RPC — re-marking dirty", { err: decrErr });
            await statsConnection.sadd("dirty:users", ...subUpdates.map((s) => s.raw_key)).catch(() => {});
          }
        }
      }
    }
  } catch (err) {
    log.error("Redis -> Supabase stats sync job failed", { err });
  }
};

// Sync every 5 minutes
const syncInterval = setInterval(syncStatsToSupabase, 5 * 60 * 1000);

// =========================================================================
// HEALTH ENDPOINT (container orchestrator healthchecks)
// =========================================================================
const healthServer =
  HEALTH_PORT > 0
    ? createServer(async (_req, res) => {
        let redisOk = false;
        try {
          redisOk = (await statsConnection.ping()) === "PONG";
        } catch {
          redisOk = false;
        }
        const ok = worker.isRunning() && paymentWorker.isRunning() && redisOk;
        res.writeHead(ok ? 200 : 503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            status: ok ? "ok" : "degraded",
            workerRunning: worker.isRunning(),
            paymentWorkerRunning: paymentWorker.isRunning(),
            redisOk,
            uptimeSec: Math.round(process.uptime()),
          })
        );
      })
    : null;

if (healthServer) {
  healthServer.on("error", (err) =>
    log.error("Health server error (worker keeps running)", { err })
  );
  healthServer.listen(HEALTH_PORT, () => {
    const addr = healthServer.address() as AddressInfo | null;
    log.info(`Health endpoint listening on port ${addr?.port ?? HEALTH_PORT}`);
  });
}

// Graceful shutdown
let isShuttingDown = false;
const shutdown = async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  log.info("Shutting down queue consumer...");
  clearInterval(syncInterval);
  try {
    await worker.close();
    await paymentWorker.close();
    await maintenanceWorker.close();
    await maintenanceQueue.close();
    healthServer?.close();
    await bullmqConnection.quit();
    await statsConnection.quit();
  } catch (err) {
    log.error("Error while closing connections during shutdown", { err });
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

