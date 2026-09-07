// packages/shared/src/plans.ts
// Single source of truth for plan limits, quotas, and server-side pricing resolution.
// Hybrid Architecture: Dynamically resolves from database subscription overrides and process.env.

export type PlanKey = "free" | "pro" | "enterprise";
export type BillingInterval = "monthly" | "yearly";

export interface PlanLimits {
  id: PlanKey;
  name: string;
  maxCampaigns: number;
  maxSendsPerMonth: number;
}

function parseEnvInt(val: string | undefined, fallback: number): number {
  if (val !== undefined && val !== "") {
    const num = Number(val);
    if (Number.isFinite(num)) return num;
  }
  return fallback;
}

/**
 * Dynamically resolves baseline plan limits directly from environment variables.
 */
export function getPlanLimits(planKey: PlanKey): PlanLimits {
  if (planKey === "enterprise") {
    const maxCampaigns =
      typeof process !== "undefined"
        ? parseEnvInt(process.env?.ENTERPRISE_PLAN_MAX_CAMPAIGNS, 5000)
        : 5000;

    const maxSendsPerMonth =
      typeof process !== "undefined"
        ? parseEnvInt(process.env?.ENTERPRISE_PLAN_MAX_SENDS, 500000)
        : 500000;

    return {
      id: "enterprise",
      name: "Enterprise",
      maxCampaigns,
      maxSendsPerMonth,
    };
  }

  if (planKey === "pro") {
    const maxCampaigns =
      typeof process !== "undefined"
        ? parseEnvInt(process.env?.PRO_PLAN_MAX_CAMPAIGNS, 1000)
        : 1000;

    const maxSendsPerMonth =
      typeof process !== "undefined"
        ? parseEnvInt(process.env?.PRO_PLAN_MAX_SENDS, 100000)
        : 100000;

    return {
      id: "pro",
      name: "Pro",
      maxCampaigns,
      maxSendsPerMonth,
    };
  }

  const maxCampaigns =
    typeof process !== "undefined"
      ? parseEnvInt(process.env?.FREE_PLAN_MAX_CAMPAIGNS, 1)
      : 1;

  const maxSendsPerMonth =
    typeof process !== "undefined"
      ? parseEnvInt(process.env?.FREE_PLAN_MAX_SENDS, 1000)
      : 1000;

  return {
    id: "free",
    name: "Free",
    maxCampaigns,
    maxSendsPerMonth,
  };
}

/**
 * Dynamic PLANS mapping with getters that evaluate process.env on every access.
 */
export const PLANS = {
  get free(): PlanLimits {
    return getPlanLimits("free");
  },
  get pro(): PlanLimits {
    return getPlanLimits("pro");
  },
  get enterprise(): PlanLimits {
    return getPlanLimits("enterprise");
  },
};

/**
 * Returns true only when the subscription is on pro or enterprise plan
 * AND its status is 'active'. on_hold / cancelled / expired = NOT active paid.
 */
export function isProActive(sub: {
  plan?: string | null;
  status?: string | null;
} | null | undefined): boolean {
  return (sub?.plan === "pro" || sub?.plan === "enterprise") && sub?.status === "active";
}

/**
 * Returns the effective plan limits for a subscription.
 * Checks for custom per-user database overrides first, then plan baseline, then environment defaults.
 */
export function getEffectivePlan(sub: {
  plan?: string | null;
  status?: string | null;
  max_campaigns?: number | null;
  max_sends_per_month?: number | null;
  custom_plan_name?: string | null;
} | null | undefined): PlanLimits {
  const isPaidActive = isProActive(sub);
  const planKey: PlanKey = isPaidActive ? (sub?.plan === "enterprise" ? "enterprise" : "pro") : "free";
  const baseLimits = getPlanLimits(planKey);

  const customCampaigns =
    typeof sub?.max_campaigns === "number" && sub.max_campaigns > 0
      ? sub.max_campaigns
      : undefined;

  const customSends =
    typeof sub?.max_sends_per_month === "number" && sub.max_sends_per_month > 0
      ? sub.max_sends_per_month
      : undefined;

  const customName = (sub?.custom_plan_name || "").trim() || baseLimits.name;

  return {
    id: baseLimits.id,
    name: customName,
    maxCampaigns: customCampaigns ?? baseLimits.maxCampaigns,
    maxSendsPerMonth: customSends ?? baseLimits.maxSendsPerMonth,
  };
}

export interface LocalizedPlanPrice {
  isIndia: boolean;
  currency: "INR" | "USD";
  symbol: string;
  provider: "cashfree" | "dodo";
  billingInterval: BillingInterval;
  amount: number;
  monthlyPrice: number;
  yearlyPrice: number;
  monthlyEquivalent: number;
  fullAnnualPrice: number;
  savingsAmount: number;
  discountPercent: number;
  displayPrice: string;
  shortPrice: string;
  annualTotalDisplay: string;
}

export interface LocalizedPricingBundle {
  isIndia: boolean;
  currency: "INR" | "USD";
  symbol: string;
  provider: "cashfree" | "dodo";
  discountPercent: number;
  monthly: LocalizedPlanPrice;
  yearly: LocalizedPlanPrice;
}

/**
 * Resolves localized pricing for a specific billing interval strictly from environment variables.
 * India ('IN') -> INR with Cashfree.
 * All other countries -> USD with Dodo Payments.
 * Pure dynamic resolution: ZERO hardcoded pricing or discount constants.
 */
export function formatCurrencyAmount(amount: number): string {
  if (Number.isInteger(amount)) {
    return amount.toString();
  }
  return amount.toFixed(2);
}

export function getLocalizedPlanPrice(
  countryCode?: string | null,
  billingInterval: BillingInterval = "monthly"
): LocalizedPlanPrice {
  const isIndia = (countryCode || "").trim().toUpperCase() === "IN";

  // 1. Dynamic discount percentage from environment configuration (0 if unconfigured)
  const rawDiscount =
    typeof process !== "undefined"
      ? (process.env?.PRO_YEARLY_DISCOUNT_PERCENT ?? process.env?.NEXT_PUBLIC_PRO_YEARLY_DISCOUNT_PERCENT)
      : undefined;
  const parsedDiscount = rawDiscount !== undefined && rawDiscount !== "" ? Number(rawDiscount) : NaN;
  const discountPercent = Number.isFinite(parsedDiscount)
    ? Math.max(0, Math.min(100, parsedDiscount))
    : 0;

  // 2. Base monthly plan price strictly from environment configuration (0 if unconfigured)
  const rawInr =
    typeof process !== "undefined"
      ? (process.env?.PRO_PRICE_INR ?? process.env?.NEXT_PUBLIC_PRO_PRICE_INR)
      : undefined;
  const parsedInr = rawInr !== undefined && rawInr !== "" ? Number(rawInr) : NaN;
  const inrMonthly = Number.isFinite(parsedInr) && parsedInr > 0 ? parsedInr : 0;

  const rawUsd =
    typeof process !== "undefined"
      ? (process.env?.PRO_PRICE_USD ?? process.env?.NEXT_PUBLIC_PRO_PRICE_USD)
      : undefined;
  const parsedUsd = rawUsd !== undefined && rawUsd !== "" ? Number(rawUsd) : NaN;
  const usdMonthly = Number.isFinite(parsedUsd) && parsedUsd > 0 ? parsedUsd : 0;

  const currency = isIndia ? ("INR" as const) : ("USD" as const);
  const symbol = isIndia ? "₹" : "$";
  const provider = isIndia ? ("cashfree" as const) : ("dodo" as const);

  const monthlyPrice = isIndia ? inrMonthly : usdMonthly;

  // 3. Exact Dynamic Annual Discount calculation without rounding
  const fullAnnualPrice = Number((monthlyPrice * 12).toFixed(2));
  const yearlyPrice = Number((fullAnnualPrice * (1 - discountPercent / 100)).toFixed(2));
  const monthlyEquivalent = Number((monthlyPrice * (1 - discountPercent / 100)).toFixed(2));
  const savingsAmount = Number(Math.max(0, fullAnnualPrice - yearlyPrice).toFixed(2));

  const isYearly = billingInterval === "yearly";
  const amount = isYearly ? yearlyPrice : monthlyPrice;

  const formattedEquivalent = formatCurrencyAmount(monthlyEquivalent);
  const formattedAmount = formatCurrencyAmount(amount);
  const formattedYearly = formatCurrencyAmount(yearlyPrice);

  return {
    isIndia,
    currency,
    symbol,
    provider,
    billingInterval,
    amount,
    monthlyPrice,
    yearlyPrice,
    monthlyEquivalent,
    fullAnnualPrice,
    savingsAmount,
    discountPercent,
    displayPrice: isYearly ? `${symbol}${formattedEquivalent}/month` : `${symbol}${formattedAmount}/month`,
    shortPrice: isYearly ? `${symbol}${formattedEquivalent}/mo` : `${symbol}${formattedAmount}/mo`,
    annualTotalDisplay: `${symbol}${formattedYearly}/year`,
  };
}

/**
 * Returns both monthly and yearly server-calculated pricing bundles for a user location.
 * Used by Server Components to pass full pricing state to client modals.
 */
export function getLocalizedPricingBundle(countryCode?: string | null): LocalizedPricingBundle {
  const monthly = getLocalizedPlanPrice(countryCode, "monthly");
  const yearly = getLocalizedPlanPrice(countryCode, "yearly");

  return {
    isIndia: monthly.isIndia,
    currency: monthly.currency,
    symbol: monthly.symbol,
    provider: monthly.provider,
    discountPercent: yearly.discountPercent,
    monthly,
    yearly,
  };
}
