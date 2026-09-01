// apps/web/src/lib/payments/geo.ts
// Universal geolocation and regional pricing resolver.
// Works seamlessly across VPS self-hosting (Nginx/Docker), Cloudflare, Vercel, and localhost.

import { getLocalizedPlanPrice } from "@AutoDM/shared";

/** Common Indian timezones used for client-side hint detection */
const INDIAN_TIMEZONES = new Set([
  "Asia/Kolkata",
  "Asia/Calcutta",
  "IST",
  "Asia/Colombo",
]);

/**
 * Resolves the user's country code from request headers, timezone hints, or env overrides.
 *
 * Evaluation Order:
 * 1. FORCE_GEO_COUNTRY env override (useful for testing/local debug).
 * 2. Standard proxy country headers (x-country-code, cf-ipcountry, x-vercel-ip-country, x-real-ip-country).
 * 3. Client timezone hint header (x-user-timezone, e.g. 'Asia/Kolkata').
 * 4. Cookie hint (autodm_tz or autodm_country).
 * 5. Accept-Language header fallback (e.g., contains 'en-IN', 'hi-IN').
 */
export function resolveCountryCode(headers: Headers, cookies?: { get(name: string): { value: string } | undefined }): string {
  // 1. Env override for local testing
  if (process.env.FORCE_GEO_COUNTRY) {
    return process.env.FORCE_GEO_COUNTRY.trim().toUpperCase();
  }

  // 2. Direct edge proxy headers
  const headerCountry =
    headers.get("x-country-code") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-vercel-ip-country") ||
    headers.get("x-real-ip-country");

  if (headerCountry && headerCountry.length === 2 && headerCountry !== "XX") {
    return headerCountry.trim().toUpperCase();
  }

  // 3. Client timezone hint header
  const timezone = headers.get("x-user-timezone");
  if (timezone && INDIAN_TIMEZONES.has(timezone.trim())) {
    return "IN";
  }

  // 4. Cookie hint
  if (cookies) {
    const cookieCountry = cookies.get("autodm_country")?.value;
    if (cookieCountry && cookieCountry.length === 2) {
      return cookieCountry.trim().toUpperCase();
    }

    const cookieTz = cookies.get("autodm_tz")?.value;
    if (cookieTz && INDIAN_TIMEZONES.has(cookieTz.trim())) {
      return "IN";
    }
  }

  // 5. Accept-Language heuristic fallback
  const acceptLanguage = headers.get("accept-language") || "";
  if (/[-_]IN\b/i.test(acceptLanguage) || /\b(hi|ta|te|kn|ml|mr|gu|pa|bn)[-_]/i.test(acceptLanguage)) {
    return "IN";
  }

  return "GLOBAL";
}

/**
 * Returns localized pricing and provider details for the current request.
 */
export function resolveRegionalPricing(headers: Headers, cookies?: { get(name: string): { value: string } | undefined }) {
  const countryCode = resolveCountryCode(headers, cookies);
  return getLocalizedPlanPrice(countryCode);
}
