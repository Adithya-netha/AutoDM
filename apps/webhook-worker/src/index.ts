import express, { type Request, type Response } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import dotenv from "dotenv";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { createLogger, type PaymentQueueMessage } from "@AutoDM/shared";
import { verifyMetaSignature } from "./verify-signature";
import { verifyCashfreeSignature } from "./verify-cashfree-signature";
import { extractCommentsFromPayload, extractDmInteractionsFromPayload, extractStoryInteractionsFromPayload } from "./parse-comment";
import { matchAndEnqueueComments, handleAndEnqueueInteractions, matchAndEnqueueStoryInteractions } from "./match-campaigns";

dotenv.config();

const log = createLogger("Webhook");
const app = express();
// Trust first proxy hop (Caddy / Nginx / Cloudflare on production VPS)
app.set("trust proxy", 1);

// Standard HTTP security headers
app.use(helmet());

// Rate limiter: Only penalizes failed/unauthorized requests (max 60 failed attempts/min per IP).
// Legitimate signed Meta & Cashfree webhook deliveries (200 OK) are NEVER throttled during viral traffic spikes.
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: "Too many unauthorized or failed webhook requests from this IP. Please check your credentials.",
});
app.use("/api/webhooks", webhookLimiter);

// Accept PORT (standard) or WEBHOOK_WORKER_PORT (compose healthcheck var) — single source of truth.
const port = Number(process.env.PORT || process.env.WEBHOOK_WORKER_PORT || 3001);

/** In-flight matching tasks allowed before ingestion applies backpressure.
 *  Protects memory during sustained traffic spikes; env-tunable. */
const MAX_CONCURRENT_MATCHING = (() => {
  const parsed = parseInt(process.env.MATCHING_MAX_CONCURRENT || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 100;
})();

/** Express Request extended with the raw body captured for HMAC verification. */
interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
if (!process.env.REDIS_URL && process.env.NODE_ENV === "production") {
  log.error("CRITICAL: REDIS_URL is not set in production — refusing insecure localhost fallback");
  process.exit(1);
}
// Single consolidated Redis client (Queue producers do not require blocking connections)
const redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
redis.on("error", (err) => log.error("Redis client error", { err }));

// Initialize BullMQ Queues with shared Redis connection
const sendQueue = new Queue("SEND_QUEUE", { connection: redis });
const paymentQueue = new Queue<PaymentQueueMessage>("PAYMENT_QUEUE", { connection: redis });

// Raw body is required for HMAC verification. Cap payload size to protect memory
// during traffic spikes (Meta webhook payloads are small; 256kb is generous).
app.use(
  express.json({
    limit: "256kb",
    verify: (req: Request, _res: Response, buf: Buffer) => {
      (req as RequestWithRawBody).rawBody = buf;
    },
  })
);

let isShuttingDown = false;
let inFlightMatchingCount = 0;

app.get("/health", async (_req, res) => {
  if (isShuttingDown) {
    return res.status(503).send("SHUTTING_DOWN");
  }
  try {
    const pong = await redis.ping();
    const ok = pong === "PONG";
    res.status(ok ? 200 : 503).send(ok ? "OK" : "REDIS_DOWN");
  } catch {
    res.status(503).send("REDIS_DOWN");
  }
});

// 0. Environment Validation on Startup
if (!process.env.META_APP_SECRET || !process.env.META_WEBHOOK_VERIFY_TOKEN || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  log.error("CRITICAL: Missing required environment variables (META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, or SUPABASE_SERVICE_ROLE_KEY)");
  process.exit(1);
}
if (!process.env.CASHFREE_SECRET_KEY) {
  // Cashfree webhooks will 401 until configured — warn loudly but keep Meta path alive.
  log.warn("CASHFREE_SECRET_KEY is not set — /api/webhooks/cashfree will reject all deliveries");
}

// Timing-safe compare for the short verify token (defense-in-depth against timing probes).
function timingSafeTokenEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

// 1. GET verification for Meta Webhook Subscription
app.get("/api/webhooks/meta", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN || "";
  const tokenOk =
    typeof token === "string" && typeof mode === "string" && timingSafeTokenEqual(token, expected);
  if (mode === "subscribe" && tokenOk) {
    // Echo as plain text — never reflect untrusted input as text/html.
    // Coerce in case Meta omits the challenge param on a malformed handshake.
    res.status(200).type("text/plain").send(String(challenge ?? ""));
  } else {
    log.warn("Webhook subscription verification rejected", {
      mode: String(mode ?? ""),
      hasChallenge: Boolean(challenge),
    });
    res.status(403).send("Forbidden");
  }
});

// 2. POST ingestion
app.post("/api/webhooks/meta", async (req: RequestWithRawBody, res: Response) => {
  if (isShuttingDown) {
    res.setHeader("Retry-After", "5");
    return res.status(503).send("Server shutting down");
  }

  try {
    const rawBody = req.rawBody;
    const signatureHeader = req.header("X-Hub-Signature-256") || null;
    const appSecret = process.env.META_APP_SECRET!;

    if (!rawBody) {
      // Body parser did not capture a raw body — nothing to verify.
      return res.status(400).send("Missing body");
    }

    const isValid = await verifyMetaSignature(new Uint8Array(rawBody), signatureHeader, appSecret);

    if (!isValid) {
      log.warn("Meta webhook rejected — invalid signature header");
      return res.status(401).send("Invalid signature");
    }
    const payload = req.body;

    // Extract comments, DM interactions, and Story interactions
    const comments = extractCommentsFromPayload(payload);
    const dmInteractions = extractDmInteractionsFromPayload(payload);
    const storyInteractions = extractStoryInteractionsFromPayload(payload);
    log.info("Meta webhook payload accepted", {
      commentCount: comments.length,
      interactionCount: dmInteractions.length,
      storyCount: storyInteractions.length,
    });

    // Process comments in the background with immediate non-blocking backpressure.
    if (comments.length > 0) {
      if (inFlightMatchingCount >= MAX_CONCURRENT_MATCHING) {
        log.warn("Webhook worker at capacity — applying non-blocking backpressure", {
          inFlight: inFlightMatchingCount,
          max: MAX_CONCURRENT_MATCHING,
        });
        res.setHeader("Retry-After", "5");
        return res.status(503).send("Busy — retry shortly");
      }

      inFlightMatchingCount++;
      matchAndEnqueueComments(comments, sendQueue, redis, process.env)
        .catch((err) => {
          log.error("Background matching failed", { err, commentCount: comments.length });
        })
        .finally(() => {
          inFlightMatchingCount = Math.max(0, inFlightMatchingCount - 1);
        });
    }

    // Process DM interactions (e.g. quick reply taps, text replies)
    if (dmInteractions.length > 0) {
      handleAndEnqueueInteractions(dmInteractions, sendQueue, redis, process.env)
        .catch((err) => {
          log.error("Background interaction handling failed", { err, count: dmInteractions.length });
        });
    }

    // Process Story interactions (Story replies & Story mentions)
    if (storyInteractions.length > 0) {
      matchAndEnqueueStoryInteractions(storyInteractions, sendQueue, redis, process.env)
        .catch((err) => {
          log.error("Background story matching failed", { err, count: storyInteractions.length });
        });
    }


    return res.status(200).send("OK");
  } catch (error) {
    // Always ack (200) — Meta retries non-2xx deliveries, which would
    // multiply load during incidents. The error is logged for triage.
    log.error("Unhandled error in POST webhook", { err: error });
    return res.status(200).send("OK");
  }
});


// 3. POST ingestion for Cashfree Payments Webhook
app.post("/api/webhooks/cashfree", async (req: RequestWithRawBody, res: Response) => {
  if (isShuttingDown) {
    res.setHeader("Retry-After", "5");
    return res.status(503).send("Server shutting down");
  }

  try {
    const rawBody = req.rawBody;
    const signature = req.header("x-webhook-signature") || null;
    const timestamp = req.header("x-webhook-timestamp") || null;
    const secretKey = process.env.CASHFREE_SECRET_KEY || "";

    if (!rawBody) {
      log.warn("Missing raw body in Cashfree webhook request");
      return res.status(400).send("Missing raw body");
    }

    // 1. Verify Cashfree HMAC-SHA256 signature
    const isValid = verifyCashfreeSignature(rawBody, signature, timestamp, secretKey);
    if (!isValid) {
      log.warn("Invalid Cashfree webhook signature", {
        hasSignature: Boolean(signature),
        hasTimestamp: Boolean(timestamp),
      });
      return res.status(401).send("Invalid signature");
    }

    const payload = req.body;
    const eventType = payload?.type || "UNKNOWN";
    log.info("Cashfree webhook event received", { eventType, type: eventType });

    // 2. Extract payment event data and enqueue for background processing
    const isSuccessEvent =
      eventType === "PAYMENT_SUCCESS_WEBHOOK" ||
      eventType === "ORDER_PAID_SUCCESS" ||
      (eventType === "PAYMENT_LINK_EVENT" && payload?.data?.link_status === "PAID");

    if (isSuccessEvent) {
      const order = payload?.data?.order;
      const payment = payload?.data?.payment;
      const customer = payload?.data?.customer_details;

      const orderId = String(order?.order_id || payload?.data?.link_id || payload?.data?.order_id || "");
      const paymentId = String(payment?.cf_payment_id || payload?.data?.payment_id || payload?.data?.cf_payment_id || orderId);
      const userId = String(customer?.customer_id || payload?.data?.customer_details?.customer_id || payload?.data?.customer_id || "");

      if (!orderId || !paymentId || !userId) {
        log.warn("Malformed Cashfree PAYMENT_SUCCESS payload — missing identifiers", {
          orderId,
          paymentId,
          userId,
          eventType,
        });
        return res.status(200).send("OK");
      }

      const amount =
        Number(payment?.payment_amount) ||
        Number(order?.order_amount) ||
        Number(payload?.data?.link_amount_paid) ||
        Number(payload?.data?.link_amount) ||
        0;

      const currency = String(
        payment?.payment_currency ||
        order?.order_currency ||
        payload?.data?.link_currency ||
        "INR"
      );

      const paymentMethod = String(
        payment?.payment_group ||
        payload?.data?.payment_method ||
        "upi"
      );

      const paymentTime = payment?.payment_time
        ? String(payment.payment_time)
        : payload?.event_time
        ? String(payload.event_time)
        : new Date().toISOString();

      // Never trust webhook-claimed money: clamp to sane values here and let
      // the consumer re-verify against Cashfree before fulfilling. Retries +
      // deterministic jobId make transient DB failures safe (no payment loss).
      const saneAmount = Number.isFinite(amount) && amount > 0 && amount < 10000000 ? amount : 0;
      const saneCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "INR";

      await paymentQueue.add(
        "process-cashfree-payment",
        {
          provider: "cashfree",
          eventType,
          orderId,
          paymentId,
          amount: saneAmount,
          currency: saneCurrency,
          status: "SUCCESS",
          userId,
          paymentMethod,
          paymentTime,
          rawPayload: payload,
          enqueuedAt: new Date().toISOString(),
        },
        {
          jobId: `cashfree-${paymentId}`,
          attempts: 6,
          backoff: { type: "exponential", delay: 30000 },
          removeOnComplete: 500,
          removeOnFail: 2000,
        }
      );

      log.info("Enqueued Cashfree payment success job", {
        orderId,
        paymentId,
        userId,
        amount,
        currency,
      });
    } else if (
      eventType === "PAYMENT_FAILED_WEBHOOK" ||
      eventType === "USER_DROPPED_WEBHOOK" ||
      eventType === "PAYMENT_USER_DROPPED_WEBHOOK"
    ) {
      log.info("Cashfree non-success event recorded", {
        eventType,
        orderId: payload?.data?.order?.order_id || payload?.data?.link_id,
        paymentId: payload?.data?.payment?.cf_payment_id,
      });
    }

    // Always acknowledge Cashfree with 200 OK
    return res.status(200).send("OK");
  } catch (error: unknown) {
    log.error("Unhandled error in POST /api/webhooks/cashfree", { err: error });
    return res.status(200).send("OK");
  }
});

// Graceful shutdown — close every open handle (HTTP server, queues, Redis connections)
const server = app.listen(port, () => {
  log.info(`Webhook worker listening on port ${port}`);
});

const shutdown = async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  log.info("Shutting down webhook worker, closing HTTP listener...");
  server.close();

  // Wait for in-flight matching operations to complete (up to 10s grace period)
  const drainDeadline = Date.now() + 10000;
  while (inFlightMatchingCount > 0 && Date.now() < drainDeadline) {
    log.info("Draining in-flight comment matching jobs...", { inFlight: inFlightMatchingCount });
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  try {
    await sendQueue.close();
    await paymentQueue.close();
    await redis.quit();
    log.info("All queues and connections closed cleanly");
  } catch (err) {
    log.error("Error during shutdown", { err });
  }
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
