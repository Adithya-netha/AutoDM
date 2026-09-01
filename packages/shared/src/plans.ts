// packages/shared/src/plans.ts
// Single source of truth for plan limits and helpers.
// Spec reference: §5.6
// Change plan limits HERE ONLY — no scattered magic numbers.

export const PLANS = {
  free: {
    id: "free" as const,
    name: "Free",
    maxCampaigns: 1,
    maxSendsPerMonth: 100,
    priceUsdMonthly: 0,
    priceInrMonthly: 0,
  },
  pro: {
    id: "pro" as const,
    name: "Pro",
    maxCampaigns: Number.POSITIVE_INFINITY,
    maxSendsPerMonth: Number.POSITIVE_INFINITY,
    priceUsdMonthly: 9,
    priceInrMonthly: 799,
  },
} as const;

export type PlanKey = keyof typeof PLANS;

/**
 * Returns true only when the subscription is on the pro plan
 * AND its status is 'active'. on_hold / cancelled / expired = NOT pro.
 */
export function isProActive(sub: {
  plan: string;
  status: string;
} | null): boolean {
  return sub?.plan === "pro" && sub?.status === "active";
}

/**
 * Returns the effective plan limits for a subscription.
 * Falls back to free limits for any non-active-pro state.
 */
export function getEffectivePlan(sub: {
  plan: string;
  status: string;
} | null) {
  return isProActive(sub) ? PLANS.pro : PLANS.free;
}

/**
 * Resolves localized pricing and default payment provider based on country code.
 * India ('IN') -> INR (₹799/mo) with Cashfree.
 * All other countries -> USD ($9/mo) with Dodo Payments.
 */
export function getLocalizedPlanPrice(countryCode?: string | null) {
  const isIndia = (countryCode || "").trim().toUpperCase() === "IN";
  const inrPrice = typeof process !== "undefined" && process.env?.PRO_PRICE_INR
    ? Number(process.env.PRO_PRICE_INR) || PLANS.pro.priceInrMonthly
    : PLANS.pro.priceInrMonthly;
  const usdPrice = typeof process !== "undefined" && process.env?.PRO_PRICE_USD
    ? Number(process.env.PRO_PRICE_USD) || PLANS.pro.priceUsdMonthly
    : PLANS.pro.priceUsdMonthly;

  const amount = isIndia ? inrPrice : usdPrice;
  const currency = isIndia ? ("INR" as const) : ("USD" as const);
  const symbol = isIndia ? "₹" : "$";
  const provider = isIndia ? ("cashfree" as const) : ("dodo" as const);

  return {
    isIndia,
    currency,
    symbol,
    amount,
    provider,
    displayPrice: `${symbol}${amount}/month`,
    shortPrice: `${symbol}${amount}/mo`,
  };
}

