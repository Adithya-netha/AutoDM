'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2Icon, ArrowRightIcon } from '../icons';

interface PricingSectionProps {
  discountPercent?: number;
  baseMonthlyUsd?: number;
}

export default function PricingSection({
  discountPercent = 20,
  baseMonthlyUsd = 9,
}: PricingSectionProps) {
  const [annualBilling, setAnnualBilling] = useState(true);

  const formatPrice = (num: number) => {
    if (Number.isInteger(num)) return num.toString();
    return num.toFixed(2);
  };

  const yearlyPriceUsd = Number((baseMonthlyUsd * 12 * (1 - discountPercent / 100)).toFixed(2));
  const monthlyEquivalentUsd = Number((baseMonthlyUsd * (1 - discountPercent / 100)).toFixed(2));

  return (
    <section id="pricing" className="scroll-mt-20 py-20 lg:py-28 bg-white/70 border-t border-surface-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs">
            Transparent Pricing
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
            Start free. Upgrade as you scale.
          </h2>
          <p className="text-sm sm:text-base text-surface-600">
            No surprise fees. No lock-in contracts. Cancel anytime with 1 click.
          </p>

          {/* Monthly vs Annual Toggle */}
          <div className="inline-flex items-center gap-2 p-1 rounded-2xl bg-surface-100 border border-surface-200 shadow-inner">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                !annualBilling
                  ? 'bg-white text-surface-900 shadow-sm'
                  : 'text-surface-600 hover:text-surface-900'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                annualBilling
                  ? 'bg-white text-surface-900 shadow-sm'
                  : 'text-surface-600 hover:text-surface-900'
              }`}
            >
              <span>Annual Billing</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                SAVE {discountPercent}%
              </span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {/* Free Starter */}
          <div className="glass-card p-8 flex flex-col justify-between hover:-translate-y-1 transition-all duration-200">
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-surface-900">Starter Plan</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold text-surface-900">$0</span>
                  <span className="text-xs text-surface-500 font-semibold">/ month · Free Forever</span>
                </div>
                <p className="text-xs sm:text-sm text-surface-600 mt-2">
                  Perfect for testing automation on your most viral post.
                </p>
              </div>

              <ul className="space-y-3 text-xs sm:text-sm text-surface-700">
                {[
                  '1 Active Automated Campaign',
                  '1,000 Automated DMs / month',
                  'Official Meta Graph API Protection',
                  'Standard Delivery Queue',
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-surface-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link href="/login" className="btn-secondary w-full justify-center mt-8 text-xs sm:text-sm py-3">
              Get Started Free
            </Link>
          </div>

          {/* Pro Tier */}
          <div className="glass-card p-8 flex flex-col justify-between border-brand-400/80 shadow-brand-lg hover:shadow-glow-brand relative overflow-hidden bg-white hover:-translate-y-1 transition-all duration-200">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-brand-gradient" />
            <span className="absolute top-5 right-5 badge bg-brand-600 text-white text-[10px] font-bold shadow-brand-sm">
              MOST POPULAR
            </span>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-surface-900">Drop Autopilot Pro</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold text-surface-900">
                    {annualBilling ? `$${formatPrice(monthlyEquivalentUsd)}` : `$${formatPrice(baseMonthlyUsd)}`}
                  </span>
                  <span className="text-xs text-surface-500 font-semibold">
                    {annualBilling ? `/ month (billed $${formatPrice(yearlyPriceUsd)}/yr)` : '/ month (billed monthly)'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-surface-600 mt-2">
                  Unlimited power across all your Reels, carousels, and launches.
                </p>
              </div>

              <ul className="space-y-3 text-xs sm:text-sm text-surface-700">
                {[
                  'Unlimited Active Campaigns',
                  'Unlimited Automated DMs',
                  'Priority Instant Delivery Queue (< 1.5s)',
                  'Full Analytics & Click Tracking',
                  'Priority 24/7 Creator Support',
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-brand-600 shrink-0" />
                    <span className="font-semibold text-surface-900">{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link href="/login" className="btn-brand w-full justify-center mt-8 text-xs sm:text-sm py-3 shadow-brand-lg">
              <span>Upgrade to Pro</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
