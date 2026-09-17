import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  resolveCountryCode,
  resolveRegionalPricing,
  resolveFullRegionalPricingBundle,
} from "../lib/payments/geo";

describe("Geo & Regional Pricing Engine (apps/web)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.PRO_PRICE_INR = "799";
    process.env.PRO_PRICE_USD = "9";
    process.env.PRO_YEARLY_DISCOUNT_PERCENT = "20";
    delete process.env.FORCE_GEO_COUNTRY;
    delete process.env.DEFAULT_GEO_COUNTRY;
    delete process.env.TRUST_GEO_HEADERS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("resolveCountryCode", () => {
    it("prioritizes FORCE_GEO_COUNTRY env override when present", () => {
      process.env.FORCE_GEO_COUNTRY = "in";
      const headers = new Headers({ "cf-ipcountry": "US" });
      const country = resolveCountryCode(headers);
      expect(country).toBe("IN");
    });

    it("ignores spoofable geo headers by default (H4)", () => {
      // Any buyer can set these with curl/devtools — must not affect pricing
      expect(resolveCountryCode(new Headers({ "cf-ipcountry": "us" }))).toBe("IN");
      expect(resolveCountryCode(new Headers({ "x-country-code": "us" }))).toBe("IN");
      expect(resolveCountryCode(new Headers({ "x-vercel-ip-country": "gb" }))).toBe("IN");
      expect(resolveCountryCode(new Headers({ "x-real-ip-country": "de" }))).toBe("IN");
    });

    it("honors edge headers only when TRUST_GEO_HEADERS=true", () => {
      process.env.TRUST_GEO_HEADERS = "true";
      expect(resolveCountryCode(new Headers({ "cf-ipcountry": "in" }))).toBe("IN");
      expect(resolveCountryCode(new Headers({ "x-vercel-ip-country": "gb" }))).toBe("GB");
      expect(resolveCountryCode(new Headers({ "cf-ipcountry": "XX" }))).toBe("IN");
    });

    it("ignores placeholder or invalid length header countries", () => {
      process.env.TRUST_GEO_HEADERS = "true";
      const headers = new Headers({ "cf-ipcountry": "XX" });
      expect(resolveCountryCode(headers)).toBe("IN");
    });

    it("ignores autodm_country cookie override (spoofable, H4)", () => {
      const headers = new Headers();
      const mockCookies = {
        get: (name: string) => (name === "autodm_country" ? { value: "us" } : undefined),
      };
      expect(resolveCountryCode(headers, mockCookies)).toBe("IN");
    });

    it("falls back to DEFAULT_GEO_COUNTRY or IN", () => {
      expect(resolveCountryCode(new Headers())).toBe("IN");

      process.env.DEFAULT_GEO_COUNTRY = "US";
      expect(resolveCountryCode(new Headers())).toBe("US");
    });
  });

  describe("resolveRegionalPricing & resolveFullRegionalPricingBundle", () => {
    it("resolves India INR Cashfree monthly pricing", () => {
      const headers = new Headers({ "cf-ipcountry": "IN" });
      const pricing = resolveRegionalPricing(headers, undefined, "monthly");

      expect(pricing.isIndia).toBe(true);
      expect(pricing.currency).toBe("INR");
      expect(pricing.symbol).toBe("₹");
      expect(pricing.provider).toBe("cashfree");
      expect(pricing.amount).toBe(799);
      expect(pricing.displayPrice).toBe("₹799/month");
    });

    it("resolves India INR Cashfree yearly pricing with exact 20% discount", () => {
      const headers = new Headers({ "cf-ipcountry": "IN" });
      const pricing = resolveRegionalPricing(headers, undefined, "yearly");

      expect(pricing.isIndia).toBe(true);
      expect(pricing.currency).toBe("INR");
      expect(pricing.amount).toBe(7670.4);
      expect(pricing.monthlyEquivalent).toBe(639.2);
      expect(pricing.discountPercent).toBe(20);
      expect(pricing.displayPrice).toBe("₹639.20/month");
      expect(pricing.annualTotalDisplay).toBe("₹7670.40/year");
    });

    it("resolves Global USD Dodo pricing for US visitors (trusted edge only)", () => {
      process.env.TRUST_GEO_HEADERS = "true";
      const headers = new Headers({ "cf-ipcountry": "US" });
      const monthly = resolveRegionalPricing(headers, undefined, "monthly");

      expect(monthly.isIndia).toBe(false);
      expect(monthly.currency).toBe("USD");
      expect(monthly.symbol).toBe("$");
      expect(monthly.provider).toBe("dodo");
      expect(monthly.amount).toBe(9);

      const yearly = resolveRegionalPricing(headers, undefined, "yearly");
      expect(yearly.amount).toBe(86.4);
      expect(yearly.monthlyEquivalent).toBe(7.2);
      expect(yearly.displayPrice).toBe("$7.20/month");
    });

    it("generates complete bundle with monthly and yearly structures", () => {
      const headers = new Headers({ "cf-ipcountry": "IN" });
      const bundle = resolveFullRegionalPricingBundle(headers);

      expect(bundle.isIndia).toBe(true);
      expect(bundle.currency).toBe("INR");
      expect(bundle.monthly.amount).toBe(799);
      expect(bundle.yearly.amount).toBe(7670.4);
      expect(bundle.discountPercent).toBe(20);
    });
  });
});
