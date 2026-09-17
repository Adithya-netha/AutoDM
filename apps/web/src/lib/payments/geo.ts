// apps/web/src/lib/payments/geo.ts
// Universal geolocation and regional pricing resolver.
// Defaults to IN (India / INR) for domestic creator focus, or GLOBAL (USD) via proxy headers.

import {
  getLocalizedPlanPrice,
  getLocalizedPricingBundle,
  type BillingInterval,
  type PlanKey,
  type PlanConfigRecord,
} from "@AutoDM/shared";

/**
 * Resolves the user's country code from server-side configuration only.
 *
 * H4: never trust client-set geo headers (x-country-code, cf-ipcountry, ...)
 * or the autodm_country cookie — any buyer can spoof them with curl/devtools
 * and pick the cheaper currency. Edge headers are honored only when the
 * operator confirms a trusted edge overwrites them (TRUST_GEO_HEADERS=true
 * behind Cloudflare/Vercel). Otherwise India/INR is the default.
 */
export function resolveCountryCode(
  headers: Headers,
  _cookies?: { get(name: string): { value: string } | undefined }
): string {
  // 1. Explicit env override (for local debugging or testing)
  if (process.env.FORCE_GEO_COUNTRY) {
    return process.env.FORCE_GEO_COUNTRY.trim().toUpperCase();
  }

  // 2. Trusted edge proxy headers (opt-in only — see H4 note above)
  if (process.env.TRUST_GEO_HEADERS === 'true') {
    const headerCountry =
      headers.get("cf-ipcountry") ||
      headers.get("x-vercel-ip-country");

    if (headerCountry && headerCountry.length === 2 && headerCountry !== "XX") {
      return headerCountry.trim().toUpperCase();
    }
  }

  if (process.env.DEFAULT_GEO_COUNTRY) {
    return process.env.DEFAULT_GEO_COUNTRY.trim().toUpperCase();
  }

  // Default fallback is domestic India (INR via Cashfree)
  return "IN";
}

/**
 * Returns localized pricing and provider details for a specific billing interval and plan.
 */
export function resolveRegionalPricing(
  headers: Headers,
  cookies?: { get(name: string): { value: string } | undefined },
  billingInterval: BillingInterval = "monthly",
  planKey: PlanKey = "pro",
  config?: PlanConfigRecord | null
) {
  const countryCode = resolveCountryCode(headers, cookies);
  return getLocalizedPlanPrice(countryCode, billingInterval, planKey, config);
}

/**
 * Returns full pricing bundle containing both monthly and yearly pricing options.
 */
export function resolveFullRegionalPricingBundle(
  headers: Headers,
  cookies?: { get(name: string): { value: string } | undefined },
  planKey: PlanKey = "pro",
  config?: PlanConfigRecord | null
) {
  const countryCode = resolveCountryCode(headers, cookies);
  return getLocalizedPricingBundle(countryCode, planKey, config);
}
