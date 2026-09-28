'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2Icon, ArrowRightIcon } from '../icons';

import type { LocalizedPricingBundle, PlanConfigRecord } from '@AutoDM/shared';

interface PricingSectionProps {
  pricingBundle?: LocalizedPricingBundle;
  maxPricingBundle?: LocalizedPricingBundle;
  discountPercent?: number;
  planConfigs?: PlanConfigRecord[];
}

interface PricingApiResponse {
  currency?: string;
  isIndia?: boolean;
  bundles?: {
    pro?: LocalizedPricingBundle;
    max?: LocalizedPricingBundle;
  };
}

export default function PricingSection({
  pricingBundle,
  maxPricingBundle,
  discountPercent: fallbackDiscount = 20,
  planConfigs,
}: PricingSectionProps) {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [livePro, setLivePro] = useState<LocalizedPricingBundle | undefined>(undefined);
  const [liveMax, setLiveMax] = useState<LocalizedPricingBundle | undefined>(undefined);

  // Converge ISR defaults to the visitor's correct regional pricing.
  // Display-only: checkout re-resolves pricing server-side, so this swap can
  // never change what a customer is charged. Fails soft to ISR props.
  useEffect(() => {
    let cancelled = false;
    const converge = async () => {
      try {
        const res = await fetch('/api/pricing', { credentials: 'same-origin' });
        if (!res.ok) return;
        const data = (await res.json()) as PricingApiResponse;
        if (cancelled || !data?.bundles) return;
        // Only swap when the server bundle actually differs (avoids a
        // needless re-render + price flash for IN visitors).
        if (data.bundles.pro && data.bundles.pro.currency !== pricingBundle?.currency) {
          setLivePro(data.bundles.pro);
        }
        if (data.bundles.max && data.bundles.max.currency !== maxPricingBundle?.currency) {
          // When the ISR shell had no max bundle (fallbacks in use),
          // accept any valid server bundle so both tiers converge.
          setLiveMax(data.bundles.max);
        }
      } catch {
        // Keep ISR defaults — correct INR for the domestic majority.
      }
    };
    converge();
    return () => {
      cancelled = true;
    };
    // Re-run only if the ISR props change (new deploy/regen).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricingBundle?.currency, maxPricingBundle?.currency]);

  const activePro = livePro ?? pricingBundle;
  const activeMax = liveMax ?? maxPricingBundle;

  const symbol = activePro?.symbol ?? '₹';
  const discountPercent = activePro?.discountPercent ?? fallbackDiscount;

  // Pro Pricing
  const proMonthly = activePro?.monthly.amount ?? 99;
  const proYearly = activePro?.yearly.amount ?? Number((proMonthly * 12 * (1 - discountPercent / 100)).toFixed(2));
  const proMonthlyEq = activePro?.yearly.monthlyEquivalent ?? Number((proMonthly * (1 - discountPercent / 100)).toFixed(2));

  // Max Pricing
  const maxMonthly = activeMax?.monthly.amount ?? 199;
  const maxYearly = activeMax?.yearly.amount ?? Number((maxMonthly * 12 * (1 - discountPercent / 100)).toFixed(2));
  const maxMonthlyEq = activeMax?.yearly.monthlyEquivalent ?? Number((maxMonthly * (1 - discountPercent / 100)).toFixed(2));

  const formatPrice = (num: number) => {
    if (Number.isInteger(num)) return num.toString();
    return num.toFixed(2);
  };

  const freeConfig = planConfigs?.find((c) => c.id === 'free');
  const proConfigRecord = planConfigs?.find((c) => c.id === 'pro');
  const maxConfigRecord = planConfigs?.find((c) => c.id === 'max');

  const freeAccountsText =
    freeConfig?.max_ig_accounts === null
      ? 'Unlimited connected Instagram accounts'
      : `${freeConfig?.max_ig_accounts ?? 1} connected Instagram account`;

  const proAccountsText =
    proConfigRecord?.max_ig_accounts === null
      ? 'Unlimited connected Instagram accounts'
      : `Connect up to ${proConfigRecord?.max_ig_accounts ?? 3} Instagram accounts`;

  const maxAccountsText =
    maxConfigRecord?.max_ig_accounts === null
      ? 'Unlimited connected Instagram accounts'
      : `Connect up to ${maxConfigRecord?.max_ig_accounts ?? 10} Instagram accounts`;

  const freeCampaignsText =
    freeConfig?.max_campaigns === null
      ? 'Unlimited active campaigns'
      : `${freeConfig?.max_campaigns ?? 5} active campaigns`;

  const freeDmsText =
    freeConfig?.max_sends_per_month === null
      ? 'Unlimited combined DMs / month'
      : `${(freeConfig?.max_sends_per_month ?? 1500).toLocaleString()} combined DMs / month`;

  const proCampaignsText =
    proConfigRecord?.max_campaigns === null
      ? 'Unlimited active campaigns'
      : `${proConfigRecord?.max_campaigns ?? 12} active campaigns`;

  const proDmsText =
    proConfigRecord?.max_sends_per_month === null
      ? 'Unlimited combined DMs / month'
      : `${(proConfigRecord?.max_sends_per_month ?? 100005).toLocaleString()} combined DMs / month`;

  const maxCampaignsText =
    maxConfigRecord?.max_campaigns === null
      ? 'Unlimited active campaigns'
      : `${maxConfigRecord?.max_campaigns ?? 50} active campaigns`;

  const maxDmsText =
    maxConfigRecord?.max_sends_per_month === null
      ? 'Unlimited combined DMs / month'
      : `${(maxConfigRecord?.max_sends_per_month ?? 500000).toLocaleString()} combined DMs / month`;

  const freeFeatures = [
    freeAccountsText,
    freeCampaignsText,
    freeDmsText,
    'Follow-to-Unlock Gate (auto-verify followers)',
    'Conversational Lead Capture (Email & Phone in DM)',
    'Built-in Leads Hub + 1-Click CSV Export',
    'Instagram Story Automation (Replies & Mentions)',
    'Post & Reel Comment-to-DM (Keywords or Any Comment)',
  ];

  const proFeatures = [
    proAccountsText,
    proCampaignsText,
    proDmsText,
    'All features unlocked with zero caps',
    'Follow-to-Unlock Gate (grow real followers)',
    'Conversational Lead Capture (Email & Phone)',
    'Built-in Leads Hub + 1-Click CSV Export',
    'Instagram Story & Post Automations',
    'Priority Meta delivery queue',
    'Priority creator support',
  ];

  const maxFeatures = [
    maxAccountsText,
    maxCampaignsText === 'Unlimited active campaigns' && maxDmsText === 'Unlimited combined DMs / month'
      ? 'Unlimited active campaigns & DMs'
      : maxCampaignsText,
    ...(maxCampaignsText === 'Unlimited active campaigns' && maxDmsText === 'Unlimited combined DMs / month'
      ? []
      : [maxDmsText]),
    'Everything in Pro with zero limits',
    '100% White-label (zero AutoDM branding)',
    'Dedicated Ultra-fast Meta delivery queue',
    'VIP Priority Support',
  ];

  return (
    <section id="pricing" className="scroll-mt-20 py-12 sm:py-16 lg:py-20 bg-white border-y border-surface-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
        <div className="text-center space-y-3 sm:space-y-4 max-w-2xl mx-auto">
          <p className="eyebrow justify-center">
            <span className="w-6 h-px bg-brand-500" /> Transparent Pricing{' '}
            <span className="w-6 h-px bg-brand-500" />
          </p>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.75rem] leading-[1.25] sm:leading-[1.25] lg:leading-[1.25] text-surface-900 text-balance">
            Start free. Scale when you grow.
          </h2>
          <p className="text-xs sm:text-sm md:text-base text-surface-600">
            Every single feature unlocked on day one. Upgrade to Pro or Max for uncapped volume and multi-account scale.
          </p>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-100 border border-surface-200 shadow-card">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !annualBilling
                  ? 'bg-white text-surface-900 shadow-card ring-1 ring-surface-900/10'
                  : 'text-surface-500 hover:text-surface-900'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                annualBilling
                  ? 'bg-white text-surface-900 shadow-card ring-1 ring-surface-900/10'
                  : 'text-surface-500 hover:text-surface-900'
              }`}
            >
              <span>Yearly</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-emerald-100 text-emerald-800">
                −{discountPercent}%
              </span>
            </button>
          </div>
        </div>

        {/* 3-Tier Grid */}
        <div className="grid md:grid-cols-3 gap-4 sm:gap-5" aria-live="polite">
          {/* Tier 1: Starter (Free) */}
          <div className="bg-white rounded-2xl border border-surface-200 p-5 sm:p-7 flex flex-col justify-between hover:shadow-md transition-all">
            <div className="space-y-5 sm:space-y-6">
              <div>
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-[0.1em] text-surface-500">Starter</h3>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-3xl sm:text-4xl text-surface-900">{symbol}0</span>
                  <span className="text-xs text-surface-500 font-semibold">forever</span>
                </div>
              </div>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-surface-700">
                {freeFeatures.map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-surface-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/login" className="btn-secondary w-full justify-center mt-8 py-3 text-xs font-bold">
              Start free
            </Link>
          </div>

          {/* Tier 2: Pro */}
          <div className="rounded-2xl p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden text-white bg-brand-gradient shadow-brand-lg">
            <div className="absolute -top-24 right-0 w-64 h-48 rounded-full bg-white/15 blur-[80px] pointer-events-none" />
            <span className="absolute top-4 right-4 sm:top-5 sm:right-5 text-[10px] font-extrabold tracking-widest bg-emerald-400 text-surface-950 px-2.5 py-1 rounded-full shadow-sm">
              MOST POPULAR
            </span>
            <div className="space-y-5 sm:space-y-6 relative">
              <div className="pr-24 sm:pr-32">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold uppercase tracking-[0.1em] text-white/90">Pro</h3>
                  <span className="text-[10px] font-bold bg-white/20 text-white px-2 py-0.5 rounded-full">
                    High Scale
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-3xl sm:text-4xl">
                    {symbol}
                    {annualBilling ? formatPrice(proMonthlyEq) : formatPrice(proMonthly)}
                  </span>
                  <span className="text-xs text-white/80 font-semibold">
                    {annualBilling ? `/ mo · ${symbol}${formatPrice(proYearly)}/yr` : '/ mo'}
                  </span>
                </div>
              </div>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-white/85">
                {proFeatures.map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2 mt-6 sm:mt-8 relative">
              <Link
                href="/login"
                className="relative inline-flex items-center justify-center gap-2 w-full py-2.5 sm:py-3 rounded-xl font-bold text-xs text-brand-700 bg-white hover:bg-brand-50 transition-all shadow-md"
              >
                <span>Get Started with Pro</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
              <p className="text-center text-[10px] text-white/80 font-medium">
                Instant activation · Secured by Cashfree
              </p>
            </div>
          </div>

          {/* Tier 3: Max (Unlimited) */}
          <div className="bg-surface-900 rounded-2xl border border-surface-800 p-5 sm:p-7 flex flex-col justify-between relative overflow-hidden text-white shadow-xl">
            <div className="absolute -top-24 right-0 w-64 h-48 rounded-full bg-violet-600/20 blur-[80px] pointer-events-none" />
            <span className="absolute top-4 right-4 sm:top-5 sm:right-5 text-[10px] font-extrabold tracking-widest bg-violet-400 text-surface-950 px-2.5 py-1 rounded-full shadow-sm">
              UNLIMITED
            </span>
            <div className="space-y-5 sm:space-y-6 relative">
              <div className="pr-24 sm:pr-28">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold uppercase tracking-[0.1em] text-violet-300">Max</h3>
                  <span className="text-[10px] font-bold bg-violet-500/20 text-violet-200 border border-violet-500/30 px-2 py-0.5 rounded-full">
                    Power Creator
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-3xl sm:text-4xl">
                    {symbol}
                    {annualBilling ? formatPrice(maxMonthlyEq) : formatPrice(maxMonthly)}
                  </span>
                  <span className="text-xs text-surface-400 font-semibold">
                    {annualBilling ? `/ mo · ${symbol}${formatPrice(maxYearly)}/yr` : '/ mo'}
                  </span>
                </div>
              </div>
              <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-surface-300">
                {maxFeatures.map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <CheckCircle2Icon className="w-4 h-4 text-violet-400 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2 mt-6 sm:mt-8 relative">
              <Link
                href="/login"
                className="relative inline-flex items-center justify-center gap-2 w-full py-2.5 sm:py-3 rounded-xl font-bold text-xs text-surface-900 bg-violet-400 hover:bg-violet-300 transition-all shadow-md"
              >
                <span>Get Started with Max</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
              <p className="text-center text-[10px] text-surface-400 font-medium">
                Uncapped automations · Zero monthly limits
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-[13px] font-semibold text-surface-700">
          {[
            'Free to start',
            'No lock-in contracts',
            'Meta-approved API',
            '100% Cloud-based (No phone needed)',
          ].map((g) => (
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
