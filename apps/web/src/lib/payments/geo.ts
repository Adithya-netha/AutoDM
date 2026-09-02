// apps/web/src/lib/payments/geo.ts
// Universal geolocation and regional pricing resolver.
// Defaults strictly to GLOBAL (USD) unless an edge proxy header indicates otherwise.

import { getLocalizedPlanPrice, getLocalizedPricingBundle, type BillingInterval } from "@AutoDM/shared";

/**
 * Resolves the user's country code from request headers or env overrides.
 * Default fallback is GLOBAL (USD).
 */
export function resolveCountryCode(
  headers: Headers,
  cookies?: { get(name: string): { value: string } | undefined }
): string {
  // 1. Explicit env override (for local debugging or testing)
  if (process.env.FORCE_GEO_COUNTRY) {
    return process.env.FORCE_GEO_COUNTRY.trim().toUpperCase();
  }

  // 2. Direct edge proxy headers (Cloudflare, Vercel, Nginx)
  const headerCountry =
    headers.get("x-country-code") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-vercel-ip-country") ||
    headers.get("x-real-ip-country");

  if (headerCountry && headerCountry.length === 2 && headerCountry !== "XX") {
    return headerCountry.trim().toUpperCase();
  }

  // 3. Cookie override if user explicitly selected currency
  if (cookies) {
    const cookieCountry = cookies.get("autodm_country")?.value;
    if (cookieCountry && cookieCountry.length === 2) {
      return cookieCountry.trim().toUpperCase();
    }
  }

  // 4. Default fallback: GLOBAL (USD)
  if (process.env.DEFAULT_GEO_COUNTRY) {
    return process.env.DEFAULT_GEO_COUNTRY.trim().toUpperCase();
  }

  return "GLOBAL";
}

/**
 * Returns localized pricing and provider details for a specific billing interval.
 */
export function resolveRegionalPricing(
  headers: Headers,
  cookies?: { get(name: string): { value: string } | undefined },
  billingInterval: BillingInterval = "monthly"
) {
  const countryCode = resolveCountryCode(headers, cookies);
  return getLocalizedPlanPrice(countryCode, billingInterval);
}

/**
 * Returns full pricing bundle containing both monthly and yearly pricing options.
 * Used by Server Components to pass complete pricing state to checkout modals.
 */
export function resolveFullRegionalPricingBundle(
  headers: Headers,
  cookies?: { get(name: string): { value: string } | undefined }
) {
  const countryCode = resolveCountryCode(headers, cookies);
  return getLocalizedPricingBundle(countryCode);
}
