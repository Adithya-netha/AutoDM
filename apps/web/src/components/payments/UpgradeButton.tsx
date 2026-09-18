// apps/web/src/components/payments/UpgradeButton.tsx
// Client component triggering the localized Pro checkout modal.

"use client";

import { useState } from "react";
import nextDynamic from "next/dynamic";
import { ZapIcon, SparklesIcon } from "../icons";
import { getLocalizedPlanPrice, type LocalizedPricingBundle } from "@AutoDM/shared";

// Code-split: the 400-line modal + Cashfree SDK wiring only loads when the
// user actually opens checkout, not with every dashboard/landing paint.
const CheckoutModal = nextDynamic(() => import("./CheckoutModal"), {
  ssr: false,
});

interface UpgradeButtonProps {
  variant?: "gradient" | "outline" | "compact";
  className?: string;
  pricingBundle?: LocalizedPricingBundle;
  maxPricingBundle?: LocalizedPricingBundle;
  initialPlan?: "pro" | "max";
  displayPrice?: string;
  shortPrice?: string;
  isIndia?: boolean;
  currency?: string;
  symbol?: string;
  amount?: number;
  label?: string;
}

export default function UpgradeButton({
  variant = "gradient",
  className = "",
  pricingBundle,
  maxPricingBundle,
  initialPlan = "pro",
  displayPrice,
  shortPrice,
  isIndia = true,
  currency = "INR",
  symbol = "₹",
  amount,
  label,
}: UpgradeButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Dynamically resolve short price without any hardcoded strings
  const fallbackShortPrice = getLocalizedPlanPrice(isIndia ? "IN" : "GLOBAL", "yearly").shortPrice;
  const activeShortPrice = pricingBundle?.yearly.shortPrice || shortPrice || fallbackShortPrice;
  const hasValidPrice = activeShortPrice && !activeShortPrice.includes("0/mo") && !activeShortPrice.includes("0.00/mo");
  const buttonLabel = label || (
    hasValidPrice
      ? (variant === "compact" ? `Upgrade (${activeShortPrice})` : `Upgrade to Pro · ${activeShortPrice}`)
      : "Upgrade to Pro"
  );

  return (
    <>
      {variant === "gradient" && (
        <button
          onClick={() => setIsOpen(true)}
          type="button"
          className={`btn-brand px-5 py-2.5 text-sm ${className}`}
        >
          <ZapIcon className="w-4 h-4" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === "outline" && (
        <button
          onClick={() => setIsOpen(true)}
          type="button"
          className={`btn-secondary px-5 py-2.5 text-sm ${className}`}
        >
          <SparklesIcon className="w-4 h-4 text-brand-600" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === "compact" && (
        <button
          onClick={() => setIsOpen(true)}
          type="button"
          className={`btn-brand px-3 py-1.5 text-xs ${className}`}
        >
          <ZapIcon className="w-3.5 h-3.5" />
          <span>{buttonLabel}</span>
        </button>
      )}

      <CheckoutModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        pricingBundle={pricingBundle}
        maxPricingBundle={maxPricingBundle}
        initialPlan={initialPlan}
        displayPrice={displayPrice}
        shortPrice={shortPrice}
        isIndia={isIndia}
        currency={currency}
        symbol={symbol}
        amount={amount}
      />
    </>
  );
}
