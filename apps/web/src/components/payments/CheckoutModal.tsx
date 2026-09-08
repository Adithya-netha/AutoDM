// apps/web/src/components/payments/CheckoutModal.tsx
// High-converting 1-click Pro checkout modal with interactive Yearly (20% OFF) / Monthly toggle.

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
  amount: fallbackAmount,
}: CheckoutModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleModalClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      router.push("/dashboard");
    }
  }, [onClose, router]);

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
      if (e.key === "Escape" && isOpen) {
        handleModalClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleModalClose]);

  if (!isOpen || !mounted) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/50 backdrop-blur-md animate-backdrop-fade overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleModalClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-surface-200 shadow-2xl overflow-hidden text-left animate-modal-pop my-auto">

        {/* Top gradient bar */}
        <div className="h-1.5 w-full bg-brand-gradient" />

        <div className="p-6 sm:p-7 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand-md text-lg">
                🚀
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-brand-50 text-brand-700 border border-brand-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-600 animate-pulse" />
                  Coming Very Soon
                </span>
                <h3 className="text-base sm:text-lg font-bold text-surface-900 mt-1">
                  Pro is coming very soon ✨
                </h3>
              </div>
            </div>
            <button
              onClick={handleModalClose}
              className="p-1.5 rounded-lg text-surface-400 hover:text-surface-700 hover:bg-surface-100 transition-colors cursor-pointer"
              type="button"
              aria-label="Close"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Core Message (Option 2) */}
          <div className="p-4 rounded-2xl bg-surface-50 border border-surface-200/80 space-y-2">
            <p className="text-sm text-surface-700 leading-relaxed">
              Until it arrives, automate your Instagram comments with our <strong className="text-surface-900 font-bold">Forever Free Plan</strong> — <strong className="text-brand-700 font-semibold">1,000 DMs every month</strong> at zero cost.
            </p>
            <p className="text-xs text-surface-500">
              No credit card required. No trial expiration. Completely on us.
            </p>
          </div>

          {/* Features Unlocked for Free */}
          <div className="space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-surface-400">
              Everything included on your Free Plan:
            </p>
            {[
              { label: "1,000 Automated DMs / Month", sub: "plenty to launch and monetize" },
              { label: "1 Active Campaign at a Time", sub: "pick your highest-converting post" },
              { label: "Official Meta Graph API", sub: "100% account safety & compliance" },
              { label: "Early Bird Pro Notification", sub: "first in line for exclusive founder pricing" },
            ].map((feat) => (
              <div key={feat.label} className="flex items-start gap-3 text-xs sm:text-[13px]">
                <CheckCircle2Icon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-surface-600">
                  <strong className="text-surface-900 font-semibold">{feat.label}</strong>
                  {" — "}{feat.sub}
                </span>
              </div>
            ))}
          </div>

          {/* Trust badges */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { icon: ZapIcon, label: "Instant Setup", color: "text-amber-500" },
              { icon: ShieldCheckIcon, label: "Meta Compliant", color: "text-brand-600" },
              { icon: SparklesIcon, label: "Zero Cost", color: "text-emerald-600" },
            ].map(({ icon: Icon, label, color }) => (
              <div key={label} className="p-2 rounded-xl bg-surface-50/75 border border-surface-200 flex flex-col items-center gap-1 text-center">
                <Icon className={`w-3.5 h-3.5 ${color}`} />
                <span className="text-[10px] font-semibold text-surface-600">{label}</span>
              </div>
            ))}
          </div>

          {/* Action Button */}
          <div className="space-y-2.5 pt-2">
            <button
              onClick={() => {
                handleModalClose();
                router.push("/dashboard/new");
              }}
              type="button"
              className="btn-brand w-full justify-center py-3 text-sm font-bold shadow-brand-md cursor-pointer"
            >
              <span>Start Free Automations</span>
              <ArrowRightIcon className="w-4 h-4" />
            </button>
            <button
              onClick={handleModalClose}
              type="button"
              className="w-full text-center text-xs font-semibold text-surface-500 hover:text-surface-800 transition-colors py-1 cursor-pointer"
            >
              Continue on Forever Free Plan
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
