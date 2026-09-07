import { describe, it, expect } from "vitest";
import { parseMetaSignedRequest } from "../lib/data-deletion";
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

  const sig = tamper
    ? Buffer.from("tampered_signature_data_bytes_123456").toString("base64url")
    : hmac;

  if (reverse) {
    return `${payloadBase64Url}.${sig}`;
  }
  return `${sig}.${payloadBase64Url}`;
}

describe("Data Deletion Engine (apps/web)", () => {
  const secret = "test_meta_app_secret_1234567890abcdef";

  describe("parseMetaSignedRequest", () => {
    it("successfully parses standard Meta format (<sig>.<payload>)", () => {
      const payload = {
        algorithm: "HMAC-SHA256",
        user_id: "17841400000000001",
        issued_at: 1720000000,
      };

      const signedRequest = createSignedRequest(payload, secret, false);
      const result = parseMetaSignedRequest(signedRequest, secret);

      expect(result).not.toBeNull();
      expect(result?.user_id).toBe("17841400000000001");
      expect(result?.algorithm).toBe("HMAC-SHA256");
      expect(result?.issued_at).toBe(1720000000);
    });

    it("successfully parses reversed format (<payload>.<sig>)", () => {
      const payload = {
        algorithm: "HMAC-SHA256",
        user_id: "17841400000000002",
        issued_at: 1720000000,
      };

      const signedRequest = createSignedRequest(payload, secret, true);
      const result = parseMetaSignedRequest(signedRequest, secret);

      expect(result).not.toBeNull();
      expect(result?.user_id).toBe("17841400000000002");
    });

    it("rejects signed_request with invalid secret", () => {
      const payload = {
        algorithm: "HMAC-SHA256",
        user_id: "17841400000000003",
      };

      const signedRequest = createSignedRequest(payload, secret);
      const result = parseMetaSignedRequest(signedRequest, "wrong_secret");

      expect(result).toBeNull();
    });

    it("rejects signed_request with tampered signature", () => {
      const payload = {
        algorithm: "HMAC-SHA256",
        user_id: "17841400000000004",
      };

      const signedRequest = createSignedRequest(payload, secret, false, true);
      const result = parseMetaSignedRequest(signedRequest, secret);

      expect(result).toBeNull();
    });

    it("rejects payload missing user_id", () => {
      const payload = {
        algorithm: "HMAC-SHA256",
        issued_at: 1720000000,
      };

      const signedRequest = createSignedRequest(payload, secret);
      const result = parseMetaSignedRequest(signedRequest, secret);

      expect(result).toBeNull();
    });

    it("rejects payload with unsupported algorithm", () => {
      const payload = {
        algorithm: "MD5",
        user_id: "17841400000000005",
      };

      const signedRequest = createSignedRequest(payload, secret);
      const result = parseMetaSignedRequest(signedRequest, secret);

      expect(result).toBeNull();
    });

    it("returns null on malformed or empty inputs", () => {
      expect(parseMetaSignedRequest("", secret)).toBeNull();
      expect(parseMetaSignedRequest("not_a_valid_string", secret)).toBeNull();
      expect(parseMetaSignedRequest("part1.part2.part3", secret)).toBeNull();
      expect(parseMetaSignedRequest(".part2", secret)).toBeNull();
      expect(parseMetaSignedRequest("part1.", secret)).toBeNull();
      expect(parseMetaSignedRequest("part1.part2", "")).toBeNull();
    });
  });
});
