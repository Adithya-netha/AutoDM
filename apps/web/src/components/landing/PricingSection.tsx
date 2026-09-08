'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2Icon, ArrowRightIcon } from '../icons';

import type { LocalizedPricingBundle } from '@AutoDM/shared';

interface PricingSectionProps {
  pricingBundle?: LocalizedPricingBundle;
  discountPercent?: number;
  baseMonthlyUsd?: number;
}

export default function PricingSection({
  pricingBundle,
  discountPercent: fallbackDiscount = 0,
  baseMonthlyUsd = 0,
}: PricingSectionProps) {
  const [annualBilling, setAnnualBilling] = useState(true);

  const symbol = pricingBundle?.symbol ?? '$';
  const discountPercent = pricingBundle?.discountPercent ?? fallbackDiscount;
  const baseMonthlyPrice = pricingBundle?.monthly.amount ?? baseMonthlyUsd;

  const formatPrice = (num: number) => {
    if (Number.isInteger(num)) return num.toString();
    return num.toFixed(2);
  };

  const yearlyPrice = pricingBundle?.yearly.amount ?? Number((baseMonthlyPrice * 12 * (1 - discountPercent / 100)).toFixed(2));
  const monthlyEquivalent = pricingBundle?.yearly.monthlyEquivalent ?? Number((baseMonthlyPrice * (1 - discountPercent / 100)).toFixed(2));

  return (
    <section id="pricing" className="scroll-mt-20 py-16 lg:py-24 bg-white border-y border-surface-200">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <p className="eyebrow justify-center"><span className="w-6 h-px bg-brand-500" /> Pricing <span className="w-6 h-px bg-brand-500" /></p>
          <h2 className="font-display text-3xl sm:text-[2.75rem] leading-tight text-surface-900">
            Start free. Pay when it pays.
          </h2>
          <p className="text-surface-600">
            One campaign free, forever. Upgrade when comment volume turns into real revenue.
          </p>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-100 border border-surface-200 shadow-card">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !annualBilling ? 'bg-white text-surface-900 shadow-card ring-1 ring-surface-900/10' : 'text-surface-500 hover:text-surface-900'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                annualBilling ? 'bg-white text-surface-900 shadow-card ring-1 ring-surface-900/10' : 'text-surface-500 hover:text-surface-900'
              }`}
            >
              <span>Yearly</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-emerald-100 text-emerald-800">
                −{discountPercent}%
              </span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {/* Starter */}
          <div className="bg-white rounded-2xl border border-surface-200 p-8 flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-surface-500">Starter</h3>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-5xl text-surface-900">{symbol}0</span>
                  <span className="text-xs text-surface-500 font-semibold">forever</span>
                </div>
                <p className="text-sm text-surface-600 mt-2">Prove it on your best post first.</p>
              </div>
              <ul className="space-y-3 text-sm text-surface-700">
                {[
                  '1 active campaign',
                  '1,000 DMs / month',
                  'Official Meta API delivery',
                  'DM preview + delivery log',
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-surface-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/login" className="btn-secondary w-full justify-center mt-8 py-3">
              Start free
            </Link>
          </div>

          {/* Pro */}
          <div className="rounded-2xl p-8 flex flex-col justify-between relative overflow-hidden text-white bg-brand-gradient shadow-brand-lg">
            <div className="absolute -top-24 right-0 w-64 h-48 rounded-full bg-white/15 blur-[80px] pointer-events-none" />
            <span className="absolute top-5 right-5 text-[10px] font-extrabold tracking-widest bg-white text-brand-700 px-2.5 py-1 rounded-full shadow-sm">
              COMING SOON
            </span>
            <div className="space-y-6 relative">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-white/80">Pro</h3>
                  <span className="text-[10px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">Coming Very Soon</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-5xl">
                    {annualBilling ? `${symbol}${formatPrice(monthlyEquivalent)}` : `${symbol}${formatPrice(baseMonthlyPrice)}`}
                  </span>
                  <span className="text-xs text-white/80 font-semibold">
                    {annualBilling ? `/ mo · ${symbol}${formatPrice(yearlyPrice)}/yr` : '/ mo'}
                  </span>
                </div>
                <p className="text-sm text-white/85 mt-2">Every post, every launch, no caps.</p>
              </div>
              <ul className="space-y-3 text-sm text-white/85">
                {[
                  'Unlimited campaigns',
                  'Unlimited DMs',
                  'Priority < 1.5s delivery',
                  'Full logs + priority support',
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2 mt-8">
              <Link
                href="/login"
                className="relative inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold text-sm text-brand-700 bg-white hover:bg-brand-50 transition-all shadow-md"
              >
                <span>Start Free Automations</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
              <p className="text-center text-[11px] text-white/75 font-medium">
                Pro is coming very soon ✨ Automate with 1,000 DMs/mo at zero cost today.
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-[13px] font-semibold text-surface-700">
          {['Cancel anytime, 1 click', 'No lock-in contracts', 'Meta-compliant by design'].map((g) => (
            <span key={g} className="inline-flex items-center gap-1.5">
              <CheckCircle2Icon className="w-4 h-4 text-emerald-700" />
              {g}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
