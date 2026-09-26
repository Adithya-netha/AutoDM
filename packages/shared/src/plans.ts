// packages/shared/src/plans.ts
// Single source of truth for plan limits, quotas, and server-side pricing resolution.
// Hybrid Architecture: Resolves dynamically from database/Redis configurations with robust static fallbacks.

export type PlanKey = "free" | "pro" | "max" | "enterprise";
export type BillingInterval = "monthly" | "yearly";

export interface PlanLimits {
  id: PlanKey;
  name: string;
  maxCampaigns: number | null; // null indicates unlimited
  maxSendsPerMonth: number | null; // null indicates unlimited
}

export interface PlanConfigRecord {
  id: PlanKey;
  name: string;
  max_campaigns: number | null;
  max_sends_per_month: number | null;
  price_inr: number;
  price_usd: number;
  discount_percent: number;
  features?: string[] | null;
  is_active?: boolean;
}

function parseEnvInt(val: string | undefined, fallback: number): number {
  if (val !== undefined && val !== "") {
    const num = Number(val);
    if (Number.isFinite(num)) return num;
  }
  return fallback;
}

/**
 * Resolves baseline plan limits.
 * Uses dynamic database/Redis config if provided, otherwise falls back to system defaults.
 */
export function getPlanLimits(planKey: PlanKey, config?: PlanConfigRecord | null): PlanLimits {
  if (config && config.id === planKey) {
    return {
      id: planKey,
      name: config.name,
      maxCampaigns: config.max_campaigns,
      maxSendsPerMonth: config.max_sends_per_month,
    };
  }

  if (planKey === "max" || planKey === "enterprise") {
    return {
      id: planKey,
      name: planKey === "max" ? "Max" : "Enterprise",
      maxCampaigns: null, // Unlimited
      maxSendsPerMonth: null, // Unlimited
    };
  }

  if (planKey === "pro") {
    const maxCampaigns =
      typeof process !== "undefined" && process.env?.PRO_PLAN_MAX_CAMPAIGNS
        ? parseEnvInt(process.env.PRO_PLAN_MAX_CAMPAIGNS, 12)
        : 12;

    const maxSendsPerMonth =
      typeof process !== "undefined" && process.env?.PRO_PLAN_MAX_SENDS
        ? parseEnvInt(process.env.PRO_PLAN_MAX_SENDS, 100005)
        : 100005;

    return {
      id: "pro",
      name: "Pro",
      maxCampaigns,
      maxSendsPerMonth,
    };
  }

  const maxCampaigns =
    typeof process !== "undefined" && process.env?.FREE_PLAN_MAX_CAMPAIGNS
      ? parseEnvInt(process.env.FREE_PLAN_MAX_CAMPAIGNS, 5)
      : 5;

  const maxSendsPerMonth =
    typeof process !== "undefined" && process.env?.FREE_PLAN_MAX_SENDS
      ? parseEnvInt(process.env.FREE_PLAN_MAX_SENDS, 1500)
      : 1500;

  return {
    id: "free",
    name: "Free",
    maxCampaigns,
    maxSendsPerMonth,
  };
}

/**
 * Static baseline PLANS map with getters.
 */
export const PLANS = {
  get free(): PlanLimits {
    return getPlanLimits("free");
  },
  get pro(): PlanLimits {
    return getPlanLimits("pro");
  },
  get max(): PlanLimits {
    return getPlanLimits("max");
  },
  get enterprise(): PlanLimits {
    return getPlanLimits("enterprise");
  },
};

/**
 * Returns true only when the subscription is on a paid plan (pro, max, enterprise)
 * AND its status is 'active'.
 */
export function isPaidActive(sub: {
  plan?: string | null;
  status?: string | null;
} | null | undefined): boolean {
  return (
    (sub?.plan === "pro" || sub?.plan === "max" || sub?.plan === "enterprise") &&
    sub?.status === "active"
  );
}

/** Alias for isPaidActive for backward compatibility */
export const isProActive = isPaidActive;

/**
 * Returns the effective plan limits for a subscription.
 * Resolves per-user database overrides first, then dynamic plan configs, then system defaults.
 */
export function getEffectivePlan(
  sub: {
    plan?: string | null;
    status?: string | null;
    max_campaigns?: number | null;
    max_sends_per_month?: number | null;
    custom_plan_name?: string | null;
  } | null | undefined,
  config?: PlanConfigRecord | null
): PlanLimits {
  const isPaid = isPaidActive(sub);
  const planKey: PlanKey = isPaid
    ? sub?.plan === "max"
      ? "max"
      : sub?.plan === "enterprise"
      ? "enterprise"
      : "pro"
    : "free";

  const baseLimits = getPlanLimits(planKey, config);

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
    maxCampaigns: customCampaigns !== undefined ? customCampaigns : baseLimits.maxCampaigns,
    maxSendsPerMonth: customSends !== undefined ? customSends : baseLimits.maxSendsPerMonth,
  };
}

export interface LocalizedPlanPrice {
  planId: PlanKey;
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
  planId: PlanKey;
  isIndia: boolean;
  currency: "INR" | "USD";
  symbol: string;
  provider: "cashfree" | "dodo";
  discountPercent: number;
  monthly: LocalizedPlanPrice;
  yearly: LocalizedPlanPrice;
}

export function formatCurrencyAmount(amount: number): string {
  if (Number.isInteger(amount)) {
    return amount.toString();
  }
  return amount.toFixed(2);
}

/**
 * Resolves localized pricing for a specific plan and billing interval.
 *
 * PRIMARY SOURCE OF TRUTH: Database (`plan_configs` table via `config`).
 * In production, all API routes and pages resolve pricing dynamically from PostgreSQL / Redis.
 * Legacy `process.env` checks below exist solely as fallback for isolated unit test harnesses.
 */
export function getLocalizedPlanPrice(
  countryCode?: string | null,
  billingInterval: BillingInterval = "monthly",
  planKey: PlanKey = "pro",
  config?: PlanConfigRecord | null
): LocalizedPlanPrice {
  const isIndia = (countryCode || "").trim().toUpperCase() === "IN";

  // 1. Discount percentage resolution (Primary: Database config)
  let discountPercent = config?.discount_percent ?? 0;
  if (!config && typeof process !== "undefined") {
    // Legacy fallback for test runners
    const rawDiscount = process.env?.PRO_YEARLY_DISCOUNT_PERCENT ?? process.env?.NEXT_PUBLIC_PRO_YEARLY_DISCOUNT_PERCENT;
    const parsed = rawDiscount ? Number(rawDiscount) : NaN;
    if (Number.isFinite(parsed)) discountPercent = Math.max(0, Math.min(100, parsed));
  }

  // 2. Monthly Base Price resolution (Primary: Database config)
  let inrMonthly = 0;
  let usdMonthly = 0;

  if (config) {
    inrMonthly = config.price_inr;
    usdMonthly = config.price_usd;
    discountPercent = config.discount_percent;
  } else if (typeof process !== "undefined") {
    // Legacy fallback for test runners
    const rawInr =
      planKey === "max"
        ? (process.env?.MAX_PRICE_INR ?? process.env?.NEXT_PUBLIC_MAX_PRICE_INR)
        : (process.env?.PRO_PRICE_INR ?? process.env?.NEXT_PUBLIC_PRO_PRICE_INR);
    const parsedInr = rawInr ? Number(rawInr) : NaN;
    if (Number.isFinite(parsedInr) && parsedInr > 0) inrMonthly = parsedInr;

    const rawUsd =
      planKey === "max"
        ? (process.env?.MAX_PRICE_USD ?? process.env?.NEXT_PUBLIC_MAX_PRICE_USD)
        : (process.env?.PRO_PRICE_USD ?? process.env?.NEXT_PUBLIC_PRO_PRICE_USD);
    const parsedUsd = rawUsd ? Number(rawUsd) : NaN;
    if (Number.isFinite(parsedUsd) && parsedUsd > 0) usdMonthly = parsedUsd;
  }

  const currency = isIndia ? ("INR" as const) : ("USD" as const);
  const symbol = isIndia ? "₹" : "$";
  const provider = isIndia ? ("cashfree" as const) : ("dodo" as const);
  const monthlyPrice = isIndia ? inrMonthly : usdMonthly;

  // 3. Exact Dynamic Annual Discount calculation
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
    planId: planKey,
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
 * Returns both monthly and yearly pricing bundles for a plan.
 */
export function getLocalizedPricingBundle(
  countryCode?: string | null,
  planKey: PlanKey = "pro",
  config?: PlanConfigRecord | null
): LocalizedPricingBundle {
  const monthly = getLocalizedPlanPrice(countryCode, "monthly", planKey, config);
  const yearly = getLocalizedPlanPrice(countryCode, "yearly", planKey, config);

  return {
    planId: planKey,
    isIndia: monthly.isIndia,
    currency: monthly.currency,
    symbol: monthly.symbol,
    provider: monthly.provider,
    discountPercent: yearly.discountPercent,
    monthly,
    yearly,
  };
}
