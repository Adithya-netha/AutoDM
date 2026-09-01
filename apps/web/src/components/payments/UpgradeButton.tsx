// apps/web/src/components/payments/UpgradeButton.tsx
// Client component triggering the localized Cashfree checkout modal.

"use client";

import { useState } from "react";
import CheckoutModal from "./CheckoutModal";
import { ZapIcon, SparklesIcon } from "../icons";

interface UpgradeButtonProps {
  variant?: "gradient" | "outline" | "compact";
  className?: string;
  displayPrice: string;
  shortPrice: string;
  isIndia: boolean;
  currency: string;
  symbol: string;
  amount: number;
  label?: string;
}

export default function UpgradeButton({
  variant = "gradient",
  className = "",
  displayPrice,
  shortPrice,
  isIndia,
  currency,
  symbol,
  amount,
  label,
}: UpgradeButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  const buttonLabel = label || (variant === "compact" ? `Upgrade (${shortPrice})` : `Upgrade to Pro (${shortPrice})`);

  return (
    <>
      {variant === "gradient" && (
        <button
          onClick={() => setIsOpen(true)}
          type="button"
          className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-ig-gradient hover:opacity-90 transition-all hover:scale-105 shadow-[0_0_15px_rgba(131,58,180,0.4)] ${className}`}
        >
          <ZapIcon className="w-5 h-5 fill-white text-white" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === "outline" && (
        <button
          onClick={() => setIsOpen(true)}
          type="button"
          className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-medium text-sm text-white bg-white/5 border border-white/10 hover:bg-white/10 backdrop-blur-md transition-all hover:scale-105 ${className}`}
        >
          <SparklesIcon className="w-5 h-5 text-ig-pink" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === "compact" && (
        <button
          onClick={() => setIsOpen(true)}
          type="button"
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-ig-gradient hover:opacity-90 transition-all ${className}`}
        >
          <ZapIcon className="w-3.5 h-3.5 fill-white text-white" />
          <span>{buttonLabel}</span>
        </button>
      )}

      <CheckoutModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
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
