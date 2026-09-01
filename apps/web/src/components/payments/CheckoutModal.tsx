// apps/web/src/components/payments/CheckoutModal.tsx
// Sleek, high-converting, 1-click Pro checkout modal powered by Cashfree Payments.

"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  SparklesIcon,
  ZapIcon,
  XIcon,
  CheckCircle2Icon,
  ShieldCheckIcon,
  ArrowRightIcon,
  AlertTriangleIcon,
} from "../icons";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose?: () => void;
  displayPrice: string;
  shortPrice: string;
  isIndia: boolean;
  currency: string;
  symbol: string;
  amount: number;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  displayPrice,
  shortPrice,
  isIndia,
  currency: _currency,
  symbol: _symbol,
  amount: _amount,
}: CheckoutModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleModalClose = useCallback(() => {
    if (isLoading) return; // Prevent accidental close while redirecting
    if (onClose) {
      onClose();
    } else {
      router.push("/dashboard");
    }
  }, [isLoading, onClose, router]);

  // Lock body scroll when modal is open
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

  // Store user timezone in cookie to help subsequent SSR requests
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) {
        document.cookie = `autodm_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; SameSite=Lax`;
      }
    } catch {
      // Ignore cookie write errors
    }
  }, []);

  // Handle ESC key to close modal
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
      // 1. Create secure hosted payment link on Next.js server route (1-click, zero form friction)
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-timezone": Intl.DateTimeFormat().resolvedOptions().timeZone || "",
        },
        body: JSON.stringify({}),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || "Failed to initialize payment session.");
      }

      // 2. Direct redirect to secure Cashfree hosted checkout portal
      const targetUrl = data.paymentUrl || data.checkoutUrl;
      if (targetUrl) {
        window.location.href = targetUrl;
      } else {
        throw new Error("Unable to obtain payment link. Please try again.");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Something went wrong. Please try again.");
      setIsLoading(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-backdrop-fade overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleModalClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-slate-900/95 border border-slate-700/70 p-6 sm:p-7 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_40px_rgba(225,48,108,0.18)] space-y-5 relative overflow-hidden text-left backdrop-blur-2xl animate-modal-pop my-auto">
        
        {/* Top ambient brand gradient bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-ig-yellow via-ig-pink to-ig-purple" />
        
        {/* Subtle background glow */}
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-ig-pink/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-36 h-36 bg-ig-purple/15 rounded-full blur-3xl pointer-events-none" />

        {/* Modal Top Header */}
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-ig-pink/15 text-ig-pink border border-ig-pink/25">
              <SparklesIcon className="w-3.5 h-3.5 text-ig-pink" />
              AutoDM Pro
            </span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium border border-slate-700">
              {isIndia ? "🇮🇳 INR Pricing" : "🌍 Global"}
            </span>
          </div>

          <button
            onClick={handleModalClose}
            disabled={isLoading}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors disabled:opacity-40 cursor-pointer"
            title="Close"
            type="button"
            aria-label="Close modal"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Pricing Display */}
        <div className="space-y-1 relative z-10">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              {displayPrice.split("/")[0]}
            </span>
            <span className="text-slate-400 text-sm font-medium">/ month</span>
            <span className="ml-auto text-[11px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
              Instant Activation
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Unlock full automation power with zero limits and priority delivery.
          </p>
        </div>

        {/* Feature Highlights */}
        <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 text-xs relative z-10">
          <div className="flex items-start gap-2.5 text-slate-200">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span><strong className="text-white font-semibold">Unlimited Active Campaigns</strong> on all posts & reels</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-200">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span><strong className="text-white font-semibold">Unlimited Automated DMs</strong> with link auto-delivery</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-200">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span><strong className="text-white font-semibold">Priority Delivery Queue</strong> (&lt; 2s response speed)</span>
          </div>
          <div className="flex items-start gap-2.5 text-slate-200">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span><strong className="text-white font-semibold">Official Meta Graph API</strong> & 100% account safety</span>
          </div>
        </div>

        {/* Trust Badges Bar */}
        <div className="grid grid-cols-3 gap-2 py-1 text-center relative z-10">
          <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-800/60 flex flex-col items-center justify-center gap-1">
            <ShieldCheckIcon className="w-4 h-4 text-indigo-400" />
            <span className="text-[10px] font-medium text-slate-300">256-Bit SSL</span>
          </div>
          <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-800/60 flex flex-col items-center justify-center gap-1">
            <ZapIcon className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span className="text-[10px] font-medium text-slate-300">Instant Access</span>
          </div>
          <div className="p-2 rounded-lg bg-slate-950/40 border border-slate-800/60 flex flex-col items-center justify-center gap-1">
            <SparklesIcon className="w-4 h-4 text-ig-pink" />
            <span className="text-[10px] font-medium text-slate-300">Cancel Anytime</span>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 relative z-10 animate-fade-in">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Action Button Section */}
        <div className="space-y-3 pt-1 relative z-10">
          <button
            onClick={() => handleCheckout()}
            disabled={isLoading}
            type="button"
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm text-white bg-ig-gradient hover:opacity-95 active:scale-[0.99] transition-all shadow-[0_0_25px_rgba(225,48,108,0.4)] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Connecting to Secure Gateway...</span>
              </>
            ) : (
              <>
                <ZapIcon className="w-4 h-4 fill-white text-white" />
                <span>Upgrade to Pro • {shortPrice}</span>
                <ArrowRightIcon className="w-4 h-4 text-white/80 ml-0.5" />
              </>
            )}
          </button>

          {/* Payment Gateway Trust Footer */}
          <div className="text-center space-y-1">
            <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
              <span>🔒</span>
              <span>Secured by <strong>Cashfree Payments</strong></span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-500">Supports UPI, Cards & NetBanking</span>
            </p>
          </div>
        </div>

      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
