// apps/web/src/components/payments/CheckoutModal.tsx
// High-converting 1-click Pro checkout modal with interactive Yearly (20% OFF) / Monthly toggle.

"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { BillingInterval, LocalizedPricingBundle } from "@AutoDM/shared";
import {
  SparklesIcon,
  ZapIcon,
  XIcon,
  CheckCircle2Icon,
  ShieldCheckIcon,
  ArrowRightIcon,
  AlertTriangleIcon,
  SpinnerIcon,
} from "@/components/icons";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose?: () => void;
  pricingBundle?: LocalizedPricingBundle;
  // Fallbacks if bundle is not passed directly
  displayPrice?: string;
  shortPrice?: string;
  isIndia?: boolean;
  currency?: string;
  symbol?: string;
  amount?: number;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  pricingBundle,
  isIndia: fallbackIsIndia = true,
  symbol: fallbackSymbol = "₹",
  amount: fallbackAmount = 799,
}: CheckoutModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingInterval>("yearly");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const isIndia = pricingBundle?.isIndia ?? fallbackIsIndia;
  const symbol = pricingBundle?.symbol ?? fallbackSymbol;

  const formatPrice = (num: number) => {
    if (Number.isInteger(num)) return num.toString();
    return num.toFixed(2);
  };

  // Resolve monthly vs yearly display numbers dynamically without rounding
  const discountPercent = pricingBundle?.discountPercent ?? (
    typeof process !== "undefined" && process.env?.NEXT_PUBLIC_PRO_YEARLY_DISCOUNT_PERCENT
      ? Number(process.env.NEXT_PUBLIC_PRO_YEARLY_DISCOUNT_PERCENT) || 20
      : 20
  );
  const monthlyAmount = pricingBundle?.monthly.amount ?? fallbackAmount;
  const yearlyAmount = pricingBundle?.yearly.amount ?? Number((monthlyAmount * 12 * (1 - discountPercent / 100)).toFixed(2));
  const monthlyEquivalent = pricingBundle?.yearly.monthlyEquivalent ?? Number((monthlyAmount * (1 - discountPercent / 100)).toFixed(2));
  const savingsAmount = pricingBundle?.yearly.savingsAmount ?? Number(Math.max(0, monthlyAmount * 12 - yearlyAmount).toFixed(2));

  const currentPriceDisplay = billingCycle === "yearly" ? `${symbol}${formatPrice(monthlyEquivalent)}` : `${symbol}${formatPrice(monthlyAmount)}`;
  const currentButtonPrice = billingCycle === "yearly" ? `${symbol}${formatPrice(monthlyEquivalent)}/mo` : `${symbol}${formatPrice(monthlyAmount)}/mo`;

  const handleModalClose = useCallback(() => {
    if (isLoading) return;
    if (onClose) {
      onClose();
    } else {
      router.push("/dashboard");
    }
  }, [isLoading, onClose, router]);

  // Lock body scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Store timezone (Secure flag on HTTPS; Lax to accompany top-level checkout)
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) {
        const secure = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `autodm_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; SameSite=Lax${secure}`;
      }
    } catch {
      // ignore
    }
  }, []);

  // ESC to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) {
        handleModalClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, handleModalClose]);

  if (!isOpen || !mounted) return null;

  const handleCheckout = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      // Send ONLY billingCycle — server calculates the price from process.env and geo headers
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-timezone": Intl.DateTimeFormat().resolvedOptions().timeZone || "",
        },
        body: JSON.stringify({ billingCycle }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to initialize payment session.");
      }

      const targetUrl = data.paymentUrl || data.checkoutUrl;
      if (targetUrl) {
        // Open-redirect guard: only follow https URLs to our known payment
        // hosts (Cashfree + app origin). Server compromise shouldn't be able
        // to bounce users to an arbitrary phishing domain.
        let ok = false;
        try {
          const parsed = new URL(targetUrl, window.location.origin);
          ok =
            parsed.protocol === 'https:' &&
            (/\.cashfree\.com$/.test(parsed.hostname) ||
              /\.cashfree\.in$/.test(parsed.hostname) ||
              parsed.hostname === window.location.hostname);
        } catch {
          ok = false;
        }
        if (!ok) {
          throw new Error('Received an invalid payment URL. Please try again.');
        }
        window.location.href = targetUrl;
      } else {
        throw new Error(data.error || data.message || "Drop Autopilot is coming soon for global creators! We are not accepting international payments at this moment. Stay tuned!");
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setIsLoading(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-surface-950/50 backdrop-blur-md animate-backdrop-fade overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleModalClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-surface-200 shadow-2xl overflow-hidden text-left animate-modal-pop my-auto">

        {/* Top gradient bar */}
        <div className="h-1.5 w-full bg-brand-gradient" />

        <div className="p-6 sm:p-7 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-brand-gradient flex items-center justify-center shadow-brand-sm">
                <SparklesIcon className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold text-surface-900">Drop Autopilot Pro</div>
                <div className="text-xs text-surface-400">{isIndia ? "🇮🇳 INR Pricing · Cashfree" : "🌍 Global Pricing"}</div>
              </div>
            </div>
            <button
              onClick={handleModalClose}
              disabled={isLoading}
              className="p-1.5 rounded-lg text-surface-400 hover:text-surface-700 hover:bg-surface-100 transition-colors disabled:opacity-40 cursor-pointer"
              type="button"
              aria-label="Close"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Billing Cycle Switcher (Monthly vs Yearly 20% OFF) */}
          <div className="p-1 rounded-2xl bg-surface-100 border border-surface-200 flex items-center justify-between text-xs font-bold shadow-inner">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`flex-1 py-2 rounded-xl text-center transition-all cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-surface-900 shadow-sm"
                  : "text-surface-500 hover:text-surface-900"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`flex-1 py-2 rounded-xl text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                billingCycle === "yearly"
                  ? "bg-white text-surface-900 shadow-sm"
                  : "text-surface-500 hover:text-surface-900"
              }`}
            >
              <span>Annual Billing</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-accent-emerald/15 text-accent-emerald border border-accent-emerald/30">
                SAVE {discountPercent}%
              </span>
            </button>
          </div>

          {/* Price & Savings Display */}
          <div className="pb-4 border-b border-surface-100">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-surface-900 tracking-tight">
                {currentPriceDisplay}
              </span>
              <span className="text-surface-400 text-sm">/ month</span>
              {billingCycle === "yearly" ? (
                <span className="ml-auto badge bg-accent-emerald/10 text-accent-emerald border border-accent-emerald/20 text-[11px] font-bold">
                  Save {symbol}{savingsAmount}/yr
                </span>
              ) : (
                <span className="ml-auto badge bg-surface-100 text-surface-600 border border-surface-200 text-[11px]">
                  Billed Monthly
                </span>
              )}
            </div>
            <p className="text-[13px] sm:text-sm text-surface-600 font-medium mt-2 leading-relaxed">
              {billingCycle === "yearly" ? (
                <>
                  Billed as one payment of <strong className="text-surface-900 font-bold">{symbol}{formatPrice(yearlyAmount)}/year</strong> ({discountPercent}% discount applied).
                </>
              ) : (
                "Full automation power with zero limits. Cancel anytime with 1 click."
              )}
            </p>
          </div>

          {/* Features */}
          <div className="space-y-2.5">
            {[
              { label: "Unlimited Active Campaigns", sub: "on all posts & reels" },
              { label: "Unlimited Automated DMs", sub: "with link auto-delivery" },
              { label: "Priority Delivery Queue", sub: "< 1.5s response speed" },
              { label: "Official Meta Graph API", sub: "100% account protection" },
            ].map((feat) => (
              <div key={feat.label} className="flex items-start gap-3 text-sm">
                <CheckCircle2Icon className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
                <span className="text-surface-700">
                  <strong className="text-surface-900 font-semibold">{feat.label}</strong>
                  {" "}{feat.sub}
                </span>
              </div>
            ))}
          </div>

          {/* Trust badges */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: ShieldCheckIcon, label: "256-Bit SSL", color: "text-brand-600" },
              { icon: ZapIcon, label: "Instant Access", color: "text-amber-500" },
              { icon: SparklesIcon, label: "Cancel Anytime", color: "text-accent-violet" },
            ].map(({ icon: Icon, label, color }) => (
              <div key={label} className="p-2.5 rounded-xl bg-surface-50 border border-surface-200 flex flex-col items-center gap-1.5 text-center">
                <Icon className={`w-4 h-4 ${color}`} />
                <span className="text-[10px] font-semibold text-surface-600">{label}</span>
              </div>
            ))}
          </div>

          {/* Error */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2 animate-fade-in">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* CTA */}
          <div className="space-y-3 pt-1">
            <button
              onClick={() => handleCheckout()}
              disabled={isLoading}
              type="button"
              className="btn-brand w-full justify-center py-3.5 text-sm shadow-brand-lg"
            >
              {isLoading ? (
                <>
                  <SpinnerIcon className="h-4 w-4 text-white" />
                  Connecting to Secure Gateway…
                </>
              ) : (
                <>
                  <ZapIcon className="w-4 h-4" />
                  Upgrade to Pro · {currentButtonPrice}
                  <ArrowRightIcon className="w-4 h-4 opacity-80" />
                </>
              )}
            </button>

            <p className="text-center text-[11px] text-surface-400 flex items-center justify-center gap-1.5">
              <span>🔒</span>
              {isIndia ? (
                <>
                  Secured by <strong className="text-surface-600">Cashfree Payments</strong>
                  <span>·</span>
                  UPI, Cards & NetBanking
                </>
              ) : (
                <>
                  <strong className="text-surface-600">Global Checkout</strong>
                  <span>·</span>
                  Coming Soon for Global Creators
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
