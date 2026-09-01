// apps/webhook-worker/src/__tests__/verify-cashfree-signature.test.ts

import { describe, it, expect } from "vitest";
import crypto from "crypto";
import { verifyCashfreeSignature } from "../verify-cashfree-signature";

describe("verifyCashfreeSignature", () => {
  const secretKey = "test_cashfree_secret_key_123456";
  const timestamp = String(Date.now());
  const rawBody = JSON.stringify({
    type: "PAYMENT_SUCCESS_WEBHOOK",
    data: {
      order: { order_id: "cf_ord_test_1" },
      payment: { cf_payment_id: "pay_123", payment_amount: 799, payment_status: "SUCCESS" },
      customer_details: { customer_id: "user_uuid_123" },
    },
  });

  const payloadToSign = `${timestamp}${rawBody}`;
  const validSignature = crypto
    .createHmac("sha256", secretKey)
    .update(payloadToSign)
    .digest("base64");

  it("should return true for a valid signature within time window", () => {
    const isValid = verifyCashfreeSignature(rawBody, validSignature, timestamp, secretKey);
    expect(isValid).toBe(true);
  });

  it("should return true when rawBody is a Buffer", () => {
    const bufferBody = Buffer.from(rawBody, "utf8");
    const isValid = verifyCashfreeSignature(bufferBody, validSignature, timestamp, secretKey);
    expect(isValid).toBe(true);
  });

  it("should return false if payload is altered / tampered", () => {
    const tamperedBody = JSON.stringify({ ...JSON.parse(rawBody), amount: 1 });
    const isValid = verifyCashfreeSignature(tamperedBody, validSignature, timestamp, secretKey);
    expect(isValid).toBe(false);
  });

  it("should return false if timestamp is older than 5 minutes (replay attack defense)", () => {
    const staleTimestamp = String(Date.now() - 10 * 60 * 1000); // 10 mins ago
    const stalePayload = `${staleTimestamp}${rawBody}`;
    const staleSignature = crypto
      .createHmac("sha256", secretKey)
      .update(stalePayload)
      .digest("base64");

    const isValid = verifyCashfreeSignature(rawBody, staleSignature, staleTimestamp, secretKey);
    expect(isValid).toBe(false);
  });

  it("should return false if signature is missing or wrong", () => {
    expect(verifyCashfreeSignature(rawBody, null, timestamp, secretKey)).toBe(false);
    expect(verifyCashfreeSignature(rawBody, undefined, timestamp, secretKey)).toBe(false);
    expect(verifyCashfreeSignature(rawBody, "invalid_sig", timestamp, secretKey)).toBe(false);
  });

  it("should return false if timestamp is missing", () => {
    expect(verifyCashfreeSignature(rawBody, validSignature, null, secretKey)).toBe(false);
    expect(verifyCashfreeSignature(rawBody, validSignature, undefined, secretKey)).toBe(false);
  });

  it("should return false if secret key is missing or wrong", () => {
    expect(verifyCashfreeSignature(rawBody, validSignature, timestamp, "")).toBe(false);
    expect(verifyCashfreeSignature(rawBody, validSignature, timestamp, "wrong_secret")).toBe(false);
  });
});
