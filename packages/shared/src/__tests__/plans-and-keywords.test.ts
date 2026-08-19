import { describe, it, expect } from "vitest";
import { getEffectivePlan } from "../plans";
import { commentMatchesKeyword } from "../keyword";
import { constantTimeEqual, verifyHmacSha256 } from "../crypto-compare";

describe("Shared Package Tests", () => {
  describe("getEffectivePlan", () => {
    it("returns free plan defaults when subscription is null or inactive", () => {
      const freePlan = getEffectivePlan(null);
      expect(freePlan.id).toBe("free");
      expect(freePlan.maxCampaigns).toBe(1);
      expect(freePlan.maxSendsPerMonth).toBe(100);

      const pastDue = getEffectivePlan({ plan: "pro", status: "past_due" });
      expect(pastDue.id).toBe("free");
    });

    it("returns pro plan when active", () => {
      const proPlan = getEffectivePlan({ plan: "pro", status: "active" });
      expect(proPlan.id).toBe("pro");
      expect(proPlan.maxCampaigns).toBe(Infinity);
      expect(proPlan.maxSendsPerMonth).toBe(Infinity);
    });
  });

  describe("commentMatchesKeyword", () => {
    it("matches exact keywords ignoring casing and surrounding symbols", () => {
      expect(commentMatchesKeyword("Please send me the #LINK now", "link")).toBe(true);
      expect(commentMatchesKeyword("Link!", "link")).toBe(true);
      expect(commentMatchesKeyword("hello world", "link")).toBe(false);
    });
  });

  describe("constantTimeEqual and verifyHmacSha256", () => {
    it("safely evaluates byte equality in constant time", () => {
      const bufA = new Uint8Array([1, 2, 3, 4]);
      const bufB = new Uint8Array([1, 2, 3, 4]);
      const bufC = new Uint8Array([1, 2, 3, 5]);
      const bufD = new Uint8Array([1, 2, 3]);

      expect(constantTimeEqual(bufA, bufB)).toBe(true);
      expect(constantTimeEqual(bufA, bufC)).toBe(false);
      expect(constantTimeEqual(bufA, bufD)).toBe(false);
    });

    it("verifies HMAC-SHA256 signature correctly", async () => {
      const body = '{"object":"instagram"}';
      const secret = "test_app_secret";
      // Compute known HMAC for testing
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sigBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
      const hex = Array.from(new Uint8Array(sigBuf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const isValid = await verifyHmacSha256(body, secret, hex);
      expect(isValid).toBe(true);

      const isInvalid = await verifyHmacSha256(body, secret, "wronghex");
      expect(isInvalid).toBe(false);
    });
  });
});

