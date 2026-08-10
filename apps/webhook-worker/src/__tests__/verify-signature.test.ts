import { describe, it, expect } from "vitest";
import { verifyMetaSignature } from "../verify-signature";
import { verifyHmacSha256, bytesToHex } from "@AutoDM/shared/src/crypto-compare";

describe("verifyMetaSignature", () => {
  const secret = "my_super_secret";
  const payload = JSON.stringify({ test: "data" });
  const payloadBuffer = new TextEncoder().encode(payload);

  it("returns true for a valid signature", async () => {
    // Generate valid signature
    const keyData = new TextEncoder().encode(secret);
    const key = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signatureBuffer = await crypto.subtle.sign("HMAC", key, payloadBuffer);
    const signatureHex = bytesToHex(new Uint8Array(signatureBuffer));
    
    const isValid = await verifyMetaSignature(
      payloadBuffer,
      `sha256=${signatureHex}`,
      secret
    );
    
    expect(isValid).toBe(true);
  });

  it("returns false for a tampered body", async () => {
    // Generate signature for original payload
    const keyData = new TextEncoder().encode(secret);
    const key = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signatureBuffer = await crypto.subtle.sign("HMAC", key, payloadBuffer);
    const signatureHex = bytesToHex(new Uint8Array(signatureBuffer));
    
    // Tamper body
    const tamperedPayload = JSON.stringify({ test: "data_tampered" });
    const tamperedBuffer = new TextEncoder().encode(tamperedPayload);
    
    const isValid = await verifyMetaSignature(
      tamperedBuffer,
      `sha256=${signatureHex}`,
      secret
    );
    
    expect(isValid).toBe(false);
  });

  it("returns false for wrong secret", async () => {
    // Generate signature for original payload
    const keyData = new TextEncoder().encode(secret);
    const key = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signatureBuffer = await crypto.subtle.sign("HMAC", key, payloadBuffer);
    const signatureHex = bytesToHex(new Uint8Array(signatureBuffer));
    
    const isValid = await verifyMetaSignature(
      payloadBuffer,
      `sha256=${signatureHex}`,
      "wrong_secret"
    );
    
    expect(isValid).toBe(false);
  });

  it("returns false if signature header is missing or malformed", async () => {
    expect(await verifyMetaSignature(payloadBuffer, null, secret)).toBe(false);
    expect(await verifyMetaSignature(payloadBuffer, "invalid", secret)).toBe(false);
  });
});
