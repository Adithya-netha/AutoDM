import { describe, it, expect } from "vitest";
import { parseMetaSignedRequest } from "../crypto-compare.js";
import crypto from "crypto";

function createSignedRequest(
  payload: Record<string, unknown>,
  secret: string,
  reverse = false,
  tamper = false,
): string {
  const payloadJson = JSON.stringify(payload);
  const payloadBase64Url = Buffer.from(payloadJson).toString("base64url");
  const hmac = crypto.createHmac("sha256", secret).update(payloadBase64Url).digest("base64url");

  const sig = tamper ? Buffer.from("tampered_signature_data_bytes_123456").toString("base64url") : hmac;

  if (reverse) {
    return `${payloadBase64Url}.${sig}`;
  }
  return `${sig}.${payloadBase64Url}`;
}

describe("parseMetaSignedRequest", () => {
  const secret = "test_meta_app_secret_1234567890abcdef";

  it("successfully parses standard Meta signed_request (<sig>.<payload>)", async () => {
    const payload = {
      algorithm: "HMAC-SHA256",
      user_id: "17841400000000001",
      issued_at: 1720000000,
    };

    const signedRequest = createSignedRequest(payload, secret, false);
    const result = await parseMetaSignedRequest(signedRequest, secret);

    expect(result).not.toBeNull();
    expect(result?.user_id).toBe("17841400000000001");
    expect(result?.algorithm).toBe("HMAC-SHA256");
  });

  it("successfully parses reversed format (<payload>.<sig>)", async () => {
    const payload = {
      algorithm: "HMAC-SHA256",
      user_id: "17841400000000002",
      issued_at: 1720000000,
    };

    const signedRequest = createSignedRequest(payload, secret, true);
    const result = await parseMetaSignedRequest(signedRequest, secret);

    expect(result).not.toBeNull();
    expect(result?.user_id).toBe("17841400000000002");
  });

  it("rejects signed_request with invalid secret", async () => {
    const payload = {
      algorithm: "HMAC-SHA256",
      user_id: "17841400000000003",
    };

    const signedRequest = createSignedRequest(payload, secret);
    const result = await parseMetaSignedRequest(signedRequest, "wrong_secret_key");

    expect(result).toBeNull();
  });

  it("rejects signed_request with tampered signature", async () => {
    const payload = {
      algorithm: "HMAC-SHA256",
      user_id: "17841400000000004",
    };

    const signedRequest = createSignedRequest(payload, secret, false, true);
    const result = await parseMetaSignedRequest(signedRequest, secret);

    expect(result).toBeNull();
  });

  it("rejects payload missing user_id", async () => {
    const payload = {
      algorithm: "HMAC-SHA256",
      issued_at: 1720000000,
    };

    const signedRequest = createSignedRequest(payload, secret);
    const result = await parseMetaSignedRequest(signedRequest, secret);

    expect(result).toBeNull();
  });

  it("rejects malformed signed_request string without dots or invalid parts", async () => {
    expect(await parseMetaSignedRequest("not_a_valid_signed_request", secret)).toBeNull();
    expect(await parseMetaSignedRequest("part1.part2.part3", secret)).toBeNull();
    expect(await parseMetaSignedRequest("", secret)).toBeNull();
  });
});
