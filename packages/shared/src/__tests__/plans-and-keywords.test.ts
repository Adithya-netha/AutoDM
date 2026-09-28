import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getEffectivePlan, getLocalizedPlanPrice, getLocalizedPricingBundle } from "../plans";
import { commentMatchesKeyword } from "../keyword";
import { constantTimeEqual, verifyHmacSha256 } from "../crypto-compare";

describe("Shared Package Tests", () => {
  describe("getEffectivePlan", () => {
    it("returns free plan defaults when subscription is null or inactive", () => {
      const freePlan = getEffectivePlan(null);
      expect(freePlan.id).toBe("free");
      expect(freePlan.maxCampaigns).toBe(5);
      expect(freePlan.maxSendsPerMonth).toBe(1500);
      expect(freePlan.maxIgAccounts).toBe(1);

      const pastDue = getEffectivePlan({ plan: "pro", status: "past_due" });
      expect(pastDue.id).toBe("free");
      expect(pastDue.maxIgAccounts).toBe(1);
    });

    it("returns pro plan when active", () => {
      const proPlan = getEffectivePlan({ plan: "pro", status: "active" });
      expect(proPlan.id).toBe("pro");
      expect(proPlan.maxCampaigns).toBe(12);
      expect(proPlan.maxSendsPerMonth).toBe(100005);
      expect(proPlan.maxIgAccounts).toBe(3);
    });

    it("returns max plan when active", () => {
      const maxPlan = getEffectivePlan({ plan: "max", status: "active" });
      expect(maxPlan.id).toBe("max");
      expect(maxPlan.name).toBe("Max");
      expect(maxPlan.maxCampaigns).toBeNull();
      expect(maxPlan.maxSendsPerMonth).toBeNull();
      expect(maxPlan.maxIgAccounts).toBe(10);
    });

    it("returns enterprise plan when active", () => {
      const enterprisePlan = getEffectivePlan({ plan: "enterprise", status: "active" });
      expect(enterprisePlan.id).toBe("enterprise");
      expect(enterprisePlan.name).toBe("Enterprise");
      expect(enterprisePlan.maxCampaigns).toBeNull();
      expect(enterprisePlan.maxSendsPerMonth).toBeNull();
      expect(enterprisePlan.maxIgAccounts).toBeNull();
    });

    it("respects dynamic plan config max_ig_accounts overrides", () => {
      const proWithCustomConfig = getEffectivePlan(
        { plan: "pro", status: "active" },
        { id: "pro", name: "Pro Custom", max_campaigns: 20, max_sends_per_month: 50000, max_ig_accounts: 5, price_inr: 99, price_usd: 5, discount_percent: 20, features: [], is_active: true }
      );
      expect(proWithCustomConfig.maxIgAccounts).toBe(5);
    });

    it("respects custom database quota overrides and custom plan names", () => {
      const customVipPlan = getEffectivePlan({
        plan: "enterprise",
        status: "active",
        custom_plan_name: "Agency VIP Scale Plan",
        max_campaigns: 10000,
        max_sends_per_month: 1000000,
        max_ig_accounts: 50,
      });
      expect(customVipPlan.id).toBe("enterprise");
      expect(customVipPlan.name).toBe("Agency VIP Scale Plan");
      expect(customVipPlan.maxCampaigns).toBe(10000);
      expect(customVipPlan.maxSendsPerMonth).toBe(1000000);
      expect(customVipPlan.maxIgAccounts).toBe(50);
    });
  });

  describe("getLocalizedPlanPrice & getLocalizedPricingBundle", () => {
    const originalEnv = { ...process.env };

    beforeEach(() => {
      process.env.PRO_PRICE_INR = "799";
      process.env.PRO_PRICE_USD = "9";
      process.env.PRO_YEARLY_DISCOUNT_PERCENT = "20";
    });

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    it("resolves India INR monthly & exact 20% discounted yearly pricing with Cashfree from environment", () => {
      const monthly = getLocalizedPlanPrice("IN", "monthly");
      expect(monthly.isIndia).toBe(true);
      expect(monthly.currency).toBe("INR");
      expect(monthly.symbol).toBe("₹");
      expect(monthly.amount).toBe(799);
      expect(monthly.provider).toBe("cashfree");
      expect(monthly.billingInterval).toBe("monthly");

      const yearly = getLocalizedPlanPrice("IN", "yearly");
      expect(yearly.isIndia).toBe(true);
      expect(yearly.currency).toBe("INR");
      expect(yearly.amount).toBe(7670.4); // 20% off ₹9,588
      expect(yearly.monthlyEquivalent).toBe(639.2);
      expect(yearly.savingsAmount).toBe(1917.6);
      expect(yearly.discountPercent).toBe(20);
      expect(yearly.displayPrice).toBe("₹639.20/month");
      expect(yearly.annualTotalDisplay).toBe("₹7670.40/year");
      expect(yearly.provider).toBe("cashfree");
      expect(yearly.billingInterval).toBe("yearly");
    });

    it("resolves Global USD monthly & exact 20% discounted yearly pricing with Dodo from environment", () => {
      const monthly = getLocalizedPlanPrice("US", "monthly");
      expect(monthly.isIndia).toBe(false);
      expect(monthly.currency).toBe("USD");
      expect(monthly.symbol).toBe("$");
      expect(monthly.amount).toBe(9);
      expect(monthly.provider).toBe("dodo");

      const yearly = getLocalizedPlanPrice("US", "yearly");
      expect(yearly.isIndia).toBe(false);
      expect(yearly.currency).toBe("USD");
      expect(yearly.amount).toBe(86.4); // 20% off $108
      expect(yearly.monthlyEquivalent).toBe(7.2);
      expect(yearly.savingsAmount).toBe(21.6);
      expect(yearly.discountPercent).toBe(20);
      expect(yearly.displayPrice).toBe("$7.20/month");
      expect(yearly.annualTotalDisplay).toBe("$86.40/year");
      expect(yearly.provider).toBe("dodo");
    });

    it("generates full pricing bundle with both intervals for UI rendering", () => {
      const bundle = getLocalizedPricingBundle("IN");
      expect(bundle.isIndia).toBe(true);
      expect(bundle.monthly.amount).toBe(799);
      expect(bundle.yearly.amount).toBe(7670.4);
      expect(bundle.discountPercent).toBe(20);
    });

    it("dynamically recalculates prices and savings when env overrides change (e.g. price drop to ₹499)", () => {
      process.env.PRO_PRICE_INR = "499";
      process.env.PRO_YEARLY_DISCOUNT_PERCENT = "25";

      const monthly = getLocalizedPlanPrice("IN", "monthly");
      expect(monthly.amount).toBe(499);
      expect(monthly.displayPrice).toBe("₹499/month");

      const yearly = getLocalizedPlanPrice("IN", "yearly");
      // ₹499 * 12 = ₹5988, 25% off = ₹4491
      expect(yearly.amount).toBe(4491);
      expect(yearly.monthlyEquivalent).toBe(374.25);
      expect(yearly.savingsAmount).toBe(1497);
      expect(yearly.discountPercent).toBe(25);
      expect(yearly.displayPrice).toBe("₹374.25/month");
      expect(yearly.annualTotalDisplay).toBe("₹4491/year");
    });

    it("evaluates to 0 when environment variables are unconfigured (no hardcoded fallbacks)", () => {
      delete process.env.PRO_PRICE_INR;
      delete process.env.PRO_PRICE_USD;
      delete process.env.PRO_YEARLY_DISCOUNT_PERCENT;

      const unconfiguredInr = getLocalizedPlanPrice("IN", "monthly");
      expect(unconfiguredInr.amount).toBe(0);
      expect(unconfiguredInr.monthlyPrice).toBe(0);
      expect(unconfiguredInr.discountPercent).toBe(0);

      const unconfiguredUsd = getLocalizedPlanPrice("US", "monthly");
      expect(unconfiguredUsd.amount).toBe(0);
      expect(unconfiguredUsd.monthlyPrice).toBe(0);
    });
  });

  describe("commentMatchesKeyword", () => {
    it("matches exact keywords ignoring casing and surrounding symbols", () => {
      expect(commentMatchesKeyword("Please send me the #LINK now", "link")).toBe(true);
      expect(commentMatchesKeyword("Link!", "link")).toBe(true);
      expect(commentMatchesKeyword("hello world", "link")).toBe(false);
    });

    it("trims whitespace on both sides and handles substring matching", () => {
      expect(commentMatchesKeyword("  send link please  ", "  link  ")).toBe(true);
      expect(commentMatchesKeyword("mylink", "link")).toBe(true);
    });

    it("returns false for empty keywords or empty comment text", () => {
      expect(commentMatchesKeyword("Please send", "")).toBe(false);
      expect(commentMatchesKeyword("Please send", "   ")).toBe(false);
      expect(commentMatchesKeyword("", "link")).toBe(false);
    });

    it("matches quick reaction emojis commonly sent to Instagram Stories", () => {
      expect(commentMatchesKeyword("🔥", "🔥")).toBe(true);
      expect(commentMatchesKeyword("This is so good 🔥🔥", "🔥")).toBe(true);
      expect(commentMatchesKeyword("❤️", "❤️")).toBe(true);
      expect(commentMatchesKeyword("👏", "🔥")).toBe(false);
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
