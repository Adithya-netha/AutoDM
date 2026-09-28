// apps/web/src/components/payments/CheckoutModal.tsx
// Production 1-click checkout modal supporting both Pro & Max tiers
// with interactive Yearly (15% OFF) / Monthly toggle and native Cashfree Drop-in Checkout integration.

"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { LocalizedPricingBundle } from "@AutoDM/shared";
import {
  SparklesIcon,
  ZapIcon,
  XIcon,
  CheckCircle2Icon,
  ShieldCheckIcon,
  ArrowRightIcon,
  InfoIcon,
} from "@/components/icons";
import { openCashfreeDropInCheckout } from "@/lib/payments/cashfree-sdk";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose?: () => void;
  pricingBundle?: LocalizedPricingBundle;
  maxPricingBundle?: LocalizedPricingBundle;
  initialPlan?: "pro" | "max";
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
  maxPricingBundle,
  initialPlan = "pro",
  symbol: fallbackSymbol = "₹",
}: CheckoutModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<"pro" | "max">(initialPlan);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("yearly");
  const [loading, setLoading] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (initialPlan) {
      setSelectedPlan(initialPlan);
    }
  }, [initialPlan]);

  const handleModalClose = useCallback(() => {
    if (loading) return;
    setNoticeMessage(null);
    setErrorMessage(null);
    if (onClose) {
      onClose();
    } else {
      router.push("/dashboard");
    }
  }, [onClose, router, loading]);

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

  // ESC to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !loading) {
        handleModalClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, handleModalClose]);

  if (!isOpen || !mounted) return null;

  const activeBundle = selectedPlan === "max" ? (maxPricingBundle || pricingBundle) : pricingBundle;
  const symbol = activeBundle?.symbol || fallbackSymbol;
  const discountPercent = activeBundle?.discountPercent || 15;

  const isMax = selectedPlan === "max";
  const defaultMonthly = isMax ? 325 : 125;
  const defaultYearly = Math.round(defaultMonthly * 12 * (1 - discountPercent / 100));

  const monthlyPrice = isMax
    ? (maxPricingBundle?.monthly.amount ?? defaultMonthly)
    : (pricingBundle?.monthly.amount ?? defaultMonthly);

  const yearlyPrice = isMax
    ? (maxPricingBundle?.yearly.amount ?? defaultYearly)
    : (pricingBundle?.yearly.amount ?? defaultYearly);

  const yearlyMonthlyEquivalent = isMax
    ? (maxPricingBundle?.yearly.monthlyEquivalent ?? Number((yearlyPrice / 12).toFixed(2)))
    : (pricingBundle?.yearly.monthlyEquivalent ?? Number((yearlyPrice / 12).toFixed(2)));

  const currentAmount = billingCycle === "yearly" ? yearlyPrice : monthlyPrice;

  const handleProceedPayment = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      setNoticeMessage(null);

      // 1. Create order on server strictly passing planId and billingCycle
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          billingCycle,
          planId: selectedPlan,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Unable to initialize checkout session. Please try again.");
      }

      // 2. Launch Cashfree Drop-in Checkout
      if (data.provider === "cashfree" && data.paymentSessionId) {
        const checkoutResult = await openCashfreeDropInCheckout({
          paymentSessionId: data.paymentSessionId,
          mode: data.mode || "sandbox",
          redirectTarget: "_modal",
        });

        if (checkoutResult.status === "COMPLETED" || checkoutResult.status === "REDIRECTED") {
          // Trigger instant return verification and SSR upgrade on dashboard
          window.location.href = `/dashboard?payment=success&order_id=${encodeURIComponent(data.orderId)}`;
          if (onClose) onClose();
          return;
        }

        if (checkoutResult.status === "DISMISSED") {
          setNoticeMessage("Checkout window closed. You can complete your upgrade whenever you're ready.");
        } else if (checkoutResult.status === "ERROR") {
          setErrorMessage(checkoutResult.error || "Payment was not completed. Please try again.");
        }
      } else {
        throw new Error("Payment session details could not be retrieved from server.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred during checkout.";
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const features = isMax
    ? [
        { title: "Connect Up to 10 Accounts", desc: "manage multiple client & creator brands" },
        { title: "Unlimited Automations & DMs", desc: "automate every post, reel & story without caps" },
        { title: "100% White-Label", desc: "zero AutoDM branding on your automated messages" },
        { title: "Ultra-Fast Dedicated Queue", desc: "dedicated priority Graph API delivery" },
        { title: "VIP Priority Support", desc: "fast assistance and priority queue routing" },
      ]
    : [
        { title: "Connect Up to 3 Accounts", desc: "manage multiple Instagram profiles seamlessly" },
        { title: "Unlimited Automations & DMs", desc: "scale comment & story automations without limits" },
        { title: "Follow-to-Unlock Gate", desc: "verify follow status before delivering links" },
        { title: "Conversational Lead Capture", desc: "collect verified emails & phone in DM thread" },
        { title: "Story & Reel Automation", desc: "auto-reply to story mentions, replies & comments" },
        { title: "Leads Hub with CSV Export", desc: "export captured leads in 1 click" },
      ];

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/60 backdrop-blur-md animate-backdrop-fade overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) handleModalClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-surface-200 shadow-2xl overflow-hidden text-left animate-modal-pop my-auto">
        {/* Top gradient bar */}
        <div className="h-1.5 w-full bg-brand-gradient" />

        <div className="p-6 sm:p-7 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand-md text-white">
                <SparklesIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                  Instant {isMax ? "Max" : "Pro"} Activation
                </span>
                <h3 className="text-base sm:text-lg font-bold text-surface-900 mt-0.5">
                  Upgrade to Drop Autopilot {isMax ? "Max" : "Pro"}
                </h3>
              </div>
            </div>
            <button
              onClick={handleModalClose}
              disabled={loading}
              className="p-2.5 -m-1 rounded-lg text-surface-400 hover:text-surface-700 hover:bg-surface-100 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              type="button"
              aria-label="Close"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Tier Selector (Pro vs Max) */}
          <div className="p-1 bg-surface-100 rounded-xl flex items-center gap-1 border border-surface-200">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setSelectedPlan("pro");
                setErrorMessage(null);
                setNoticeMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                selectedPlan === "pro"
                  ? "bg-white text-surface-900 shadow-card ring-1 ring-surface-900/5"
                  : "text-surface-500 hover:text-surface-800"
              }`}
            >
              <ZapIcon className="w-3.5 h-3.5 text-brand-600" />
              <span>Pro (High Scale)</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setSelectedPlan("max");
                setErrorMessage(null);
                setNoticeMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                selectedPlan === "max"
                  ? "bg-white text-surface-900 shadow-card ring-1 ring-surface-900/5"
                  : "text-surface-500 hover:text-surface-800"
              }`}
            >
              <SparklesIcon className="w-3.5 h-3.5 text-violet-600" />
              <span>Max (Unlimited)</span>
            </button>
          </div>

          {/* Interactive Billing Cycle Toggle */}
          <div className="p-1 bg-surface-100 rounded-xl flex items-center gap-1 border border-surface-200">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setBillingCycle("yearly");
                setErrorMessage(null);
                setNoticeMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                billingCycle === "yearly"
                  ? "bg-white text-surface-900 shadow-card ring-1 ring-surface-900/5"
                  : "text-surface-500 hover:text-surface-800"
              }`}
            >
              <span>Yearly</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-md font-extrabold bg-emerald-100 text-emerald-800">
                −{discountPercent}% OFF
              </span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setBillingCycle("monthly");
                setErrorMessage(null);
                setNoticeMessage(null);
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-surface-900 shadow-card ring-1 ring-surface-900/5"
                  : "text-surface-500 hover:text-surface-800"
              }`}
            >
              <span>Monthly</span>
            </button>
          </div>

          {/* Pricing Highlight Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-brand-50/60 to-surface-50 border border-brand-200/70 flex items-start sm:items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-surface-500">
                {selectedPlan === "max" ? "Max Unlimited Plan" : "Pro Creator Plan"} · {billingCycle === "yearly" ? "Annual" : "Monthly"}
              </p>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="font-display text-2xl sm:text-3xl font-extrabold text-surface-900">
                  {symbol}{billingCycle === "yearly" ? yearlyMonthlyEquivalent : monthlyPrice}
                </span>
                <span className="text-xs text-surface-600 font-semibold">
                  / month
                </span>
              </div>
              <p className="text-[11px] text-surface-500 mt-0.5 font-medium">
                {billingCycle === "yearly"
                  ? `Billed as ${symbol}${yearlyPrice} / year (save ${discountPercent}%)`
                  : `Billed monthly at ${symbol}${monthlyPrice}`}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-brand-100 text-brand-800 border border-brand-200">
                {isMax ? "Unlimited All" : "High Scale"}
              </span>
            </div>
          </div>

          {/* Core Plan Features */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-surface-400">
              Everything unlocked instantly on {isMax ? "Max" : "Pro"}:
            </p>
            {features.map((feat) => (
              <div key={feat.title} className="flex items-start gap-2.5 text-xs sm:text-[13px]">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-surface-700">
                  <strong className="text-surface-900 font-semibold">{feat.title}</strong>
                  {" — "}{feat.desc}
                </span>
              </div>
            ))}
          </div>

          {/* Feedback / Status Messages */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <XIcon className="w-3.5 h-3.5 shrink-0 text-rose-600 mt-px" aria-hidden />
              <span>{errorMessage}</span>
            </div>
          )}

          {noticeMessage && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
              <InfoIcon className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-px" aria-hidden />
              <span>{noticeMessage}</span>
            </div>
          )}

          {/* Action CTA & Security Guarantee */}
          <div className="space-y-2.5 pt-1">
            <button
              onClick={handleProceedPayment}
              disabled={loading}
              type="button"
              className="btn-brand w-full justify-center py-3 text-sm font-bold shadow-brand-md cursor-pointer disabled:opacity-60 transition-all flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Connecting to Cashfree...</span>
                </>
              ) : (
                <>
                  <ZapIcon className="w-4 h-4 text-white" />
                  <span>Pay {symbol}{currentAmount} for {isMax ? "Max" : "Pro"}</span>
                  <ArrowRightIcon className="w-4 h-4 ml-1" />
                </>
              )}
            </button>

            {/* Trust and Payment Modes */}
            <div className="flex items-center justify-between text-[11px] text-surface-500 px-1 pt-1">
              <span className="inline-flex items-center gap-1">
                <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>256-bit SSL Secure</span>
              </span>
              <span className="text-surface-400">
                UPI · Cards · NetBanking
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
