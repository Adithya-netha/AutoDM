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
  },
  pro: {
    id: "pro" as const,
    name: "Pro",
    maxCampaigns: Number.POSITIVE_INFINITY,
    maxSendsPerMonth: Number.POSITIVE_INFINITY,
    priceUsdMonthly: 9,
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
