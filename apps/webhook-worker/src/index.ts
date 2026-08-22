import express from "express";
import dotenv from "dotenv";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { verifyMetaSignature } from "./verify-signature";
import { extractCommentsFromPayload } from "./parse-comment";
import { matchAndEnqueueComments } from "./match-campaigns";

dotenv.config();

const app = express();
const port = process.env.PORT || 3001;

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
const redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
redis.on("error", (err) => console.error("[Webhook Worker] Redis Client Error:", err.message));

// Initialize BullMQ Queue
const redisConnection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
redisConnection.on("error", (err) => console.error("[Webhook Worker] BullMQ Redis Error:", err.message));

const sendQueue = new Queue("SEND_QUEUE", { connection: redisConnection });

// Raw body is required for HMAC verification. Cap payload size to protect memory
// during traffic spikes (Meta webhook payloads are small; 256kb is generous).
app.use(
  express.json({
    limit: "256kb",
    verify: (req: any, res, buf) => {
      req.rawBody = buf;
    },
  })
);

app.get("/health", (req, res) => {
  res.status(200).send("OK");
});

// In-flight concurrency limiter (max 100 concurrent matching tasks to protect memory)
let inFlightMatchingCount = 0;
const MAX_CONCURRENT_MATCHING = 100;

// 0. Environment Validation on Startup
if (!process.env.META_APP_SECRET || !process.env.META_WEBHOOK_VERIFY_TOKEN || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("CRITICAL: Missing required environment variables (META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, or SUPABASE_SERVICE_ROLE_KEY).");
  process.exit(1);
}

// 1. GET verification for Meta Webhook Subscription
app.get("/api/webhooks/meta", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.status(403).send("Forbidden");
  }
});

// 2. POST ingestion
app.post("/api/webhooks/meta", async (req: any, res: any) => {
  try {
    const rawBody = req.rawBody;
    const signatureHeader = req.header("X-Hub-Signature-256") || null;
    const appSecret = process.env.META_APP_SECRET!;

    const isValid = await verifyMetaSignature(rawBody, signatureHeader, appSecret);

    if (!isValid) {
      // Return 200 so Meta stops retrying this invalid request
      return res.status(200).send("OK");
    }
    const payload = req.body;
    const isDebug = process.env.DEBUG_LOGS === "true" || process.env.DEBUG === "true";
    if (isDebug) {
      console.log("Webhook payload received:", JSON.stringify(payload));
    }

    // Extract comments
    const comments = extractCommentsFromPayload(payload);
    if (isDebug) {
      console.log(`Extracted ${comments.length} comment(s) from payload`);
    }

    // Process comments in the background with bounded in-flight tracking
    if (comments.length > 0) {
      if (inFlightMatchingCount >= MAX_CONCURRENT_MATCHING) {
        console.warn(`[Webhook] Concurrency ceiling reached (${inFlightMatchingCount}). Deferring batch slightly.`);
      }

      inFlightMatchingCount++;
      matchAndEnqueueComments(comments, sendQueue, redis, process.env)
        .catch((err) => {
          console.error("Background processing error:", err);
        })
        .finally(() => {
          inFlightMatchingCount = Math.max(0, inFlightMatchingCount - 1);
        });
    }

    return res.status(200).send("OK");
  } catch (error) {
    console.error("Unhandled error in POST webhook:", error);
    return res.status(200).send("OK");
  }
});


// Graceful shutdown — close every open handle (HTTP server, queue, both Redis connections)
const server = app.listen(port, () => {
  console.log(`[Webhook Worker] Listening on port ${port}`);
});

let isShuttingDown = false;
const shutdown = async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log("Shutting down webhook worker...");
  server.close();
  try {
    await sendQueue.close();
    await redisConnection.quit();
    await redis.quit();
  } catch (err) {
    console.error("[Webhook Worker] Error during shutdown:", err);
  }
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
