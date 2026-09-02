// apps/web/src/components/payments/UpgradeButton.tsx
// Client component triggering the localized Pro checkout modal.

"use client";

import { useState } from "react";
import CheckoutModal from "./CheckoutModal";
import { ZapIcon, SparklesIcon } from "../icons";
import type { LocalizedPricingBundle } from "@AutoDM/shared";

interface UpgradeButtonProps {
  variant?: "gradient" | "outline" | "compact";
  className?: string;
  pricingBundle?: LocalizedPricingBundle;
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
  displayPrice,
  shortPrice,
  isIndia = true,
  currency = "INR",
  symbol = "₹",
  amount,
  label,
}: UpgradeButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Default to annual billing rate by default
  const activeShortPrice = pricingBundle?.yearly.shortPrice || shortPrice || (isIndia ? "₹639.20/mo" : "$7.20/mo");
  const buttonLabel = label || (variant === "compact" ? `Upgrade (${activeShortPrice})` : `Upgrade to Pro · ${activeShortPrice}`);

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
