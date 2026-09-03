// apps/webhook-worker/src/verify-cashfree-signature.ts
// Constant-time HMAC-SHA256 signature verification for Cashfree webhooks.

import crypto from "crypto";
import { createLogger } from "@AutoDM/shared";

const log = createLogger("Webhook.CashfreeSignature");

/**
 * Verifies that an incoming webhook from Cashfree was signed with the merchant's secret key.
 *
 * Algorithm:
 * 1. Payload = timestamp + rawBody
 * 2. Expected = Base64(HMAC-SHA256(Payload, CASHFREE_SECRET_KEY))
 * 3. Constant-time comparison between received signature and expected signature.
 */
export function verifyCashfreeSignature(
  rawBody: Buffer | Uint8Array | string,
  signature: string | null | undefined,
  timestamp: string | null | undefined,
  secretKey: string,
  options?: { maxToleranceMs?: number; skipToleranceCheck?: boolean }
): boolean {
  if (!signature) {
    log.warn("x-webhook-signature header is missing");
    return false;
  }

  if (!timestamp) {
    log.warn("x-webhook-timestamp header is missing");
    return false;
  }

  if (!secretKey) {
    log.error("CASHFREE_SECRET_KEY is not configured on server");
    return false;
  }

  try {
    // 1. Replay attack defense: Verify timestamp freshness (within 5 minutes by default)
    // Fail CLOSED: missing/non-numeric timestamps are rejected, never skipped.
    if (!options?.skipToleranceCheck) {
      const tsNum = Number(timestamp);
      if (!Number.isFinite(tsNum) || tsNum <= 0) {
        log.warn("Cashfree webhook timestamp is invalid (potential replay attack)", { timestamp });
        return false;
      }
      {
        const tsMs = tsNum > 1e11 ? tsNum : tsNum * 1000;
        const diff = Math.abs(Date.now() - tsMs);
        const maxTolerance = options?.maxToleranceMs ?? 5 * 60 * 1000; // 5 minutes
        if (diff > maxTolerance) {
          log.warn("Cashfree webhook timestamp is outside tolerance window (potential replay attack)", {
            timestamp,
            diffSeconds: Math.round(diff / 1000),
          });
          return false;
        }
      }
    }

    const rawBodyString = typeof rawBody === "string" ? rawBody : Buffer.from(rawBody).toString("utf8");
    const signaturePayload = `${timestamp}${rawBodyString}`;

    const expectedSignature = crypto
      .createHmac("sha256", secretKey)
      .update(signaturePayload)
      .digest("base64");

    const sigBuf = Buffer.from(signature, "utf8");
    const expectedBuf = Buffer.from(expectedSignature, "utf8");

    if (sigBuf.length !== expectedBuf.length) {
      log.warn("Cashfree webhook signature length mismatch");
      return false;
    }

    const isValid = crypto.timingSafeEqual(sigBuf, expectedBuf);

    if (!isValid) {
      log.warn("Cashfree webhook signature mismatch");
    }

    return isValid;
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    log.error("Error verifying Cashfree webhook signature", { error: errorMsg });
    return false;
  }
}
