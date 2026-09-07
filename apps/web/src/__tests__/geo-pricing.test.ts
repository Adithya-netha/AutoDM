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

    it("extracts country from edge proxy headers (cf-ipcountry, x-country-code, x-vercel-ip-country)", () => {
      expect(resolveCountryCode(new Headers({ "cf-ipcountry": "in" }))).toBe("IN");
      expect(resolveCountryCode(new Headers({ "x-country-code": "us" }))).toBe("US");
      expect(resolveCountryCode(new Headers({ "x-vercel-ip-country": "gb" }))).toBe("GB");
      expect(resolveCountryCode(new Headers({ "x-real-ip-country": "de" }))).toBe("DE");
    });

    it("ignores placeholder or invalid length header countries", () => {
      const headers = new Headers({ "cf-ipcountry": "XX" });
      expect(resolveCountryCode(headers)).toBe("GLOBAL");
    });

    it("respects autodm_country cookie override", () => {
      const headers = new Headers();
      const mockCookies = {
        get: (name: string) => (name === "autodm_country" ? { value: "in" } : undefined),
      };
      expect(resolveCountryCode(headers, mockCookies)).toBe("IN");
    });

    it("falls back to DEFAULT_GEO_COUNTRY or GLOBAL", () => {
      expect(resolveCountryCode(new Headers())).toBe("GLOBAL");

      process.env.DEFAULT_GEO_COUNTRY = "IN";
      expect(resolveCountryCode(new Headers())).toBe("IN");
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

    it("resolves Global USD Dodo pricing for US visitors", () => {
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
