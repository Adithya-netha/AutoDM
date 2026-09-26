import Link from 'next/link';
import type { Metadata } from 'next';
import {
  InstagramIcon,
  ZapIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  SendIcon,
  ChatBubbleIcon,
  BarChartIcon,
  LockIcon,
  MetaIcon,
  UsersIcon,
  SparklesIcon,
  MailIcon,
} from '@/components/icons';
import nextDynamic from 'next/dynamic';
import FaqAccordion from '@/components/FaqAccordion';
import { FAQ_ITEMS } from '@/lib/faq-data';
import { PhoneDemoSkeleton } from '@/components/Skeletons';
import LandingNav from '@/components/landing/LandingNav';
import PricingSection from '@/components/landing/PricingSection';
import ComparisonTable from '@/components/landing/ComparisonTable';
import { LANDING_COMPARISON_ROWS } from '@/lib/comparison';
import Reveal from '@/components/Reveal';
import BrandLogo from '@/components/BrandLogo';
import JsonLd from '@/components/JsonLd';
import { resolveFullRegionalPricingBundle } from '@/lib/payments/geo';
import { getDynamicPlanConfigs } from '@/lib/admin';

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://dropautopilot.com';

/* ─── Page-specific metadata override ─── */
export const metadata: Metadata = {
  title: 'Drop Autopilot — #1 Instagram Auto DM & Lead Capture Tool (2026)',
  description:
    'Drop Autopilot is the #1 Instagram auto DM and lead capture tool. Automatically turn comments into verified leads and instant sales. Official Meta API, free to start, no password required.',
  alternates: {
    canonical: appUrl,
  },
};


const PhoneDemoAnimation = nextDynamic(
  () => import('../components/landing/PhoneDemoAnimation'),
  {
    loading: () => <PhoneDemoSkeleton />,
  }
);

/* ─── Quiet paper background — faint grid + one warm rose wash ─ */
function AmbientBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10" aria-hidden="true">
      <svg
        className="absolute inset-0 w-full h-[720px] text-surface-900/[0.055]"
        aria-hidden="true"
        style={{ maskImage: 'linear-gradient(to bottom, black 0%, transparent 85%)', WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 85%)' }}
      >
        <defs>
          <pattern id="bg-grid" x="0" y="0" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M36 0H0V36" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bg-grid)" />
      </svg>
      <div
        className="absolute -top-48 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full blur-[110px]"
        style={{ background: 'radial-gradient(ellipse, rgba(214,41,118,0.10) 0%, transparent 65%)' }}
      />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-surface-300 to-transparent" />
    </div>
  );
}

/* ─── Capability strip ───────────────────────────────────────── */
const CAPABILITIES = [
  { icon: ZapIcon, value: '< 1.5s', label: 'Instagram Auto DM delivery', sub: 'Via official Meta Graph API' },
  { icon: UsersIcon, value: '500+', label: 'Creators & brands automated', sub: 'Using Drop Autopilot daily' },
  { icon: SendIcon, value: '1M+', label: 'Automated DMs delivered', sub: 'Leads generated on autopilot' },
  { icon: LockIcon, value: '24/7', label: 'Cloud-based automation', sub: 'Runs while you sleep' },
];

/* ─── Complete feature suite — product truth & capabilities ──── */
const FEATURES = [
  {
    icon: SparklesIcon,
    number: '02',
    title: 'Instagram Story Automation',
    desc: 'Auto-reply when viewers react or reply to your Stories or tag you in theirs. Instantly send links, coupon codes, and guides to their DMs before the 24h story disappears.',
  },
  {
    icon: MailIcon,
    number: '03',
    title: 'Conversational Lead Capture',
    desc: 'Collect verified emails and WhatsApp phone numbers right in the DM thread before delivering links. Zero drop-off from external forms or landing pages.',
  },
  {
    icon: UsersIcon,
    number: '04',
    title: 'Follow-to-Unlock Gate',
    desc: 'Turn comment reach into permanent followers. Prompts commenters with an interactive [ I Followed! 🔓 ] button and verifies follow status before unlocking content.',
  },
  {
    icon: ChatBubbleIcon,
    number: '05',
    title: 'Smart Keyword Detection',
    desc: 'Catches keywords inside full natural sentences, emojis, and typos ("can I get the link please 🙏"). Or toggle "Any Comment" mode to reply to every interaction.',
  },
  {
    icon: BarChartIcon,
    number: '06',
    title: 'Leads Hub & Live Audit Logs',
    desc: 'View every captured lead with Instagram handle, contact details, and campaign source. Inspect real-time second-by-second delivery logs with 1-click CSV export.',
  },
  {
    icon: ShieldCheckIcon,
    number: '07',
    title: 'Official Meta Graph API',
    desc: 'Official Meta Graph API with scoped OAuth permissions, no sketchy browser scrapers, and zero account ban risks. Runs 24/7 in the cloud.',
  },
];

/* ─── Mini product visual: comment in, DM out ──────────────────── */
function HeroProductCard() {
  return (
    <div className="paper-panel rounded-3xl overflow-hidden shadow-card-hover">
      {/* window chrome */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 border-b border-surface-200">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-surface-200" />
          <span className="w-2.5 h-2.5 rounded-full bg-surface-200" />
          <span className="w-2.5 h-2.5 rounded-full bg-surface-200" />
        </div>
        <span className="text-[11px] font-semibold text-surface-500">dropautopilot.com/studio</span>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
          </span>
          Live
        </span>
      </div>

      <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-surface-200">
        {/* comment side */}
        <div className="p-3.5 sm:p-4 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-600">1 · Comment</p>
          <div className="flex items-start gap-2 sm:gap-2.5">
            <div className="ig-ring w-7 h-7 sm:w-8 sm:h-8 rounded-full p-[2px] shrink-0">
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[11px] font-bold text-surface-900">S</div>
            </div>
            <div className="bg-surface-50 border border-surface-200 rounded-2xl rounded-tl-md px-3 py-2 text-xs sm:text-[13px] text-surface-800">
              Please send the <span className="font-mono font-bold text-brand-600">LINK</span> 🙏
            </div>
          </div>
          <p className="text-[11px] sm:text-xs text-surface-500">on your Reel · just now</p>
        </div>
        {/* dm side */}
        <div className="p-3.5 sm:p-4 space-y-2.5 bg-surface-50/60">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-600">2 · DM sent</p>
          <div className="bg-brand-600 text-white rounded-2xl rounded-tr-md px-3 py-2 text-xs sm:text-[13px] leading-relaxed">
            Hey Sarah — here is your Growth Blueprint 👇
          </div>
          <div className="bg-white border border-surface-200 rounded-xl p-2 sm:p-2.5 flex items-center gap-2 sm:gap-2.5">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0">
              <SendIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-surface-900 truncate">Growth Blueprint · Notion</p>
              <p className="text-[11px] text-brand-600 truncate">notion.so/blueprint-2026</p>
            </div>
          </div>
          <p className="text-[11px] sm:text-xs text-emerald-700 font-semibold flex items-center gap-1">
            <CheckCircle2Icon className="w-3.5 h-3.5" /> Lead captured · Delivered in 1.1s
          </p>
        </div>
      </div>

      <div className="px-4 sm:px-5 py-2 border-t border-surface-200 flex items-center justify-end text-xs text-surface-500">
        <span className="font-mono font-semibold text-surface-700">trigger: #LINK</span>
      </div>
    </div>
  );
}

export const revalidate = 3600;

export default async function Home() {
  // ISR-cached landing: render deterministic IN/INR defaults (correct for the
  // domestic majority). Non-IN visitors converge client-side via /api/pricing
  // (same server resolver + live configs). Billing always re-resolves
  // server-side at checkout, so display patching can never change a charge.
  const planConfigs = await getDynamicPlanConfigs();
  const proConfig = planConfigs.find((c) => c.id === 'pro') || null;
  const maxConfig = planConfigs.find((c) => c.id === 'max') || null;
  const pricingBundle = resolveFullRegionalPricingBundle(new Headers(), undefined, 'pro', proConfig);
  const maxPricingBundle = resolveFullRegionalPricingBundle(new Headers(), undefined, 'max', maxConfig);

  const fmtQuota = (v: number | null) => (v === null ? 'Unlimited' : v.toLocaleString());
  const paidPlans = planConfigs.filter((c) => c.is_active && (c.price_usd > 0 || c.price_inr > 0));
  const freePlan = planConfigs.find((c) => c.id === 'free');
  const maxUsd = Math.max(0, ...planConfigs.map((c) => Number(c.price_usd) || 0));
  const schemaOffers = [
    ...(freePlan
      ? [
          {
            '@type': 'Offer',
            name: `${freePlan.name} (Free)`,
            price: '0',
            priceCurrency: 'USD',
            description: `${fmtQuota(freePlan.max_campaigns)} campaigns, ${fmtQuota(freePlan.max_sends_per_month)} DMs/month, official Meta API delivery`,
          },
        ]
      : []),
    ...paidPlans.map((c) => ({
      '@type': 'Offer',
      name: c.name,
      price: String(c.price_usd),
      priceCurrency: 'USD',
      description: `${fmtQuota(c.max_campaigns)} campaigns, ${fmtQuota(c.max_sends_per_month)} DMs/month`,
    })),
  ];
  const schemaFeatures = Array.from(
    new Set(planConfigs.flatMap((c) => (Array.isArray(c.features) ? c.features : [])))
  ).slice(0, 12);

  return (
    <div className="min-h-screen antialiased text-surface-900 relative" style={{ backgroundColor: '#FAF7F2' }}>
      <AmbientBackground />
      <LandingNav />

      {/* ─── Page-level JSON-LD: SoftwareApplication + FAQPage ─── */}
      <JsonLd data={[
        {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Drop Autopilot',
          alternateName: ['DropAutopilot', 'Drop Auto Pilot'],
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          description: 'Drop Autopilot is the #1 Instagram auto DM and lead capture platform. It automatically captures verified leads and sends private DMs when followers comment on your Instagram Reels or posts. Built on the official Meta Graph API, it is the safest and fastest Instagram automation tool for creators, brands, and businesses worldwide. Free to start, no password required.',
          url: appUrl,
          offers: {
            '@type': 'AggregateOffer',
            lowPrice: '0',
            highPrice: String(maxUsd),
            priceCurrency: 'USD',
            offerCount: schemaOffers.length,
            offers: schemaOffers,
          },
          featureList: schemaFeatures.length > 0 ? schemaFeatures : [
            'Instagram comment-to-DM automation',
            'Conversational lead capture (email & phone)',
            'Official Meta Graph API integration',
            'Sub-1.5 second DM delivery',
            'Smart keyword detection',
            'Cloud-based 24/7 delivery',
            'Lead generation and CRM sync',
            'No password required — OAuth login',
            'Delivery logs and analytics',
          ],
          screenshot: `${appUrl}/og-image.jpg`,
          creator: {
            '@type': 'Organization',
            name: 'Khagaya Automations',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        },
      ]} />

      <main>
        {/* ═══ HERO — editorial split, one idea per line ═══ */}
        <section className="relative pt-5 pb-8 sm:pt-8 sm:pb-10 lg:pt-8 lg:pb-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-3.5 sm:space-y-4 lg:space-y-3.5 animate-fade-in-up">
              <p className="eyebrow text-xs sm:text-[13px]">
                <span className="w-5 sm:w-6 h-px bg-brand-500" />
                #1 Instagram Auto DM &amp; Lead Capture Tool
              </p>
              <h1 className="font-display text-[1.85rem] sm:text-4xl md:text-5xl lg:text-[2.45rem] xl:text-[2.85rem] leading-[1.15] sm:leading-[1.15] md:leading-[1.15] lg:leading-[1.15] text-surface-900 text-balance">
                Instagram Auto DM — deliver instant DMs &amp; <em className="text-brand-600">capture leads.</em>
              </h1>
              <p className="text-xs sm:text-sm md:text-base lg:text-[14.5px] text-surface-600 leading-relaxed max-w-xl">
                <strong>Drop Autopilot</strong> is the fastest Instagram auto DM and lead capture platform.
                The second someone comments on your Reel or post, it delivers your links, guides, or promo codes privately —
                while capturing verified emails and phone numbers on autopilot. Sub-1.5s delivery via the <strong>official Meta Graph API</strong>.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-0.5">
                <Link href="/login" className="btn-brand px-6 sm:px-7 py-2.5 sm:py-3 text-xs sm:text-sm group justify-center">
                  <span>Start free</span>
                  <ArrowRightIcon className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <a href="#demo" className="btn-secondary px-6 sm:px-7 py-2 sm:py-3 text-xs sm:text-sm justify-center">
                  See how it works
                </a>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5 pt-1">
                {[
                  { icon: ShieldCheckIcon, lead: 'Meta Approved', sub: 'Official Meta API' },
                  { icon: ZapIcon, lead: 'Instant Auto DM', sub: 'Sub-1.5s delivery' },
                  { icon: UsersIcon, lead: 'Lead Capture', sub: 'Emails & phone in DM' },
                  { icon: CheckCircle2Icon, lead: 'Free to start', sub: 'No card required' },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <div key={t.lead} className="flex items-center gap-2 sm:gap-2.5 bg-white border border-surface-200/90 rounded-xl px-2.5 sm:px-3 py-2 shadow-xs hover:border-brand-200 transition-colors">
                      <span className="w-7 h-7 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-brand-600" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs sm:text-[12.5px] font-bold text-surface-900 leading-tight">{t.lead}</span>
                        <span className="block text-[10px] sm:text-[10.5px] text-surface-500 leading-tight">{t.sub}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 animate-fade-in-up delay-100 min-w-0">
              <div className="relative">
                {/* stage: concentric ring + rose wash behind the card */}
                <div className="hidden sm:block absolute -inset-2.5 sm:-inset-3 -z-10" aria-hidden="true">
                  <div className="absolute inset-0 rounded-[32px] border border-brand-200/70" />
                  <div className="absolute inset-2 sm:inset-3 rounded-[24px] border border-dashed border-brand-200" />
                  <div
                    className="absolute -top-10 -right-10 w-64 h-64 rounded-full blur-[80px]"
                    style={{ background: 'radial-gradient(circle, rgba(214,41,118,0.16) 0%, transparent 65%)' }}
                  />
                </div>
                <HeroProductCard />
                {/* floating proof chip - visible on mobile and desktop */}
                <div className="flex absolute -top-3 sm:-top-3.5 right-2 sm:right-4 animate-float items-center gap-1.5 sm:gap-2 bg-white border border-surface-200 rounded-xl px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-card-hover z-10">
                  <MetaIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-surface-900">Meta Verified</span>
                </div>
              </div>
              <p className="text-center text-xs text-surface-500 mt-3 sm:mt-4">
                A real flow: follower comments <span className="font-mono font-semibold text-surface-700">#LINK</span> → DM sent + lead captured in ~1s.
              </p>
            </div>
          </div>
        </section>

        {/* ═══ CAPABILITY STRIP — hairline, honest ═══ */}
        <section className="border-y border-surface-200 bg-white">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x border-y sm:border-y-0 sm:border-x border-surface-200">
              {CAPABILITIES.map((c) => {
                const Icon = c.icon;
                return (
                  <div key={c.label} className="bg-white p-3.5 sm:p-5 flex items-start gap-2.5 sm:gap-3.5">
                    <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-600" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-lg sm:text-2xl lg:text-[1.7rem] leading-none text-surface-900 tabular-nums">{c.value}</span>
                      <span className="block text-xs sm:text-[13px] font-bold text-surface-800 mt-1 sm:mt-1.5 leading-snug">{c.label}</span>
                      <span className="block text-[10.5px] sm:text-xs text-surface-500 font-medium leading-tight">{c.sub}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ HOW IT WORKS — 3 quiet steps ═══ */}
        <section id="how-it-works" className="scroll-mt-20 py-12 sm:py-16 lg:py-20">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
              <div className="max-w-xl space-y-2 sm:space-y-3">
                <p className="eyebrow text-xs sm:text-[13px]"><span className="w-5 sm:w-6 h-px bg-brand-500" /> Setup · 3 steps</p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.65rem] leading-[1.25] sm:leading-[1.25] lg:leading-[1.25] text-surface-900 text-balance">
                  Set up Instagram auto DM in three steps.
                </h2>
              </div>
              <p className="text-surface-600 text-sm sm:text-base max-w-sm md:text-right md:pb-1.5">
                Drop Autopilot in your workflow. If you can post a Reel, you can automate it.
              </p>
            </div>

            <div className="relative grid md:grid-cols-3 gap-4 sm:gap-5">
              <div className="hidden md:block absolute top-12 left-[16%] right-[16%] border-t-2 border-dashed border-brand-200" aria-hidden="true" />
              {[
                { n: '01', icon: InstagramIcon, title: 'Connect Instagram', desc: 'One-click Meta OAuth. We never see or store your password.' },
                { n: '02', icon: ChatBubbleIcon, title: 'Pick a post', desc: 'Choose any Reel or post, select a trigger word such as LINK or any comment.' },
                { n: '03', icon: SendIcon, title: 'DMs send themselves', desc: 'Deliver instant DMs and capture leads 24/7 in the cloud.' },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.n} className="group relative bg-white p-5 sm:p-7 pt-5 sm:pt-6 space-y-3 sm:space-y-4 rounded-2xl border border-surface-200 shadow-card hover:-translate-y-1 hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 overflow-hidden">
                    <span className="absolute top-0 left-7 right-7 h-0.5 bg-brand-500 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" aria-hidden="true" />
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-brand-md ring-4 ring-brand-100">
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <span className="font-display text-3xl sm:text-4xl text-brand-100 group-hover:text-brand-500 leading-none select-none transition-colors duration-200">{s.n}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-surface-900">{s.title}</h3>
                    <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">{s.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ LIVE DEMO ═══ */}
        <section id="demo" className="scroll-mt-20 py-12 sm:py-16 lg:py-20 bg-white border-y border-surface-200">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
            <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-end max-w-5xl mx-auto">
              <div className="lg:col-span-7 space-y-2 sm:space-y-3">
                <p className="eyebrow text-xs sm:text-[13px]"><span className="w-5 sm:w-6 h-px bg-brand-500" /> Live demo · how it works</p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.65rem] leading-[1.25] sm:leading-[1.25] lg:leading-[1.25] text-surface-900 text-balance">
                  Watch a comment turn into a customer.
                </h2>
                <p className="text-surface-600 text-sm sm:text-base">See Drop Autopilot in action: one keyword, one instant DM — exactly as your audience experiences it.</p>
              </div>
              <div className="lg:col-span-5">
                <div className="bg-white border border-surface-200 rounded-2xl p-4 sm:p-5 shadow-card space-y-2.5 sm:space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-600">What to watch for</p>
                  <ul className="space-y-2 text-xs sm:text-sm text-surface-700">
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono text-[11px] font-bold text-brand-700 bg-brand-50 border border-brand-100 rounded-md px-1.5 py-0.5 mt-0.5 shrink-0">#LINK</span>
                      <span>typed into the Reel comments</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2Icon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>the Instagram push notification firing</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2Icon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>the DM + tappable link card landing</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="relative max-w-5xl mx-auto overflow-x-clip">
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] sm:w-[560px] h-[280px] sm:h-[560px] rounded-full blur-[100px] pointer-events-none"
                aria-hidden="true"
                style={{ background: 'radial-gradient(circle, rgba(214,41,118,0.12) 0%, transparent 62%)' }}
              />
              <div className="relative">
                <PhoneDemoAnimation />
              </div>
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ FEATURES — BENTO GRID ═══ */}
        <section id="features" className="scroll-mt-20 py-12 sm:py-16 lg:py-20">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-2 sm:space-y-3 mb-8 sm:mb-10">
              <p className="eyebrow text-xs sm:text-[13px]"><span className="w-5 sm:w-6 h-px bg-brand-500" /> Complete Automation Suite</p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.65rem] leading-[1.25] sm:leading-[1.25] lg:leading-[1.25] text-surface-900 text-balance">
                Everything you need to turn viral attention into leads &amp; sales.
              </h2>
              <p className="text-surface-600 text-sm sm:text-base lg:text-lg leading-relaxed">
                From comment-to-DM triggers and Story automation to conversational email capture and follow gates — powered 100% by the official Meta Graph API.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {/* Card 01: Lead card with mini flow visual */}
              <div className="group sm:col-span-2 lg:col-span-2 bg-white rounded-2xl border border-surface-200 p-5 sm:p-7 space-y-3.5 sm:space-y-4 shadow-card hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 overflow-hidden relative">
                <div
                  className="absolute -top-16 -right-16 w-56 h-56 rounded-full blur-[70px] pointer-events-none"
                  aria-hidden="true"
                  style={{ background: 'radial-gradient(circle, rgba(214,41,118,0.14) 0%, transparent 65%)' }}
                />
                <div className="flex items-center justify-between relative">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-brand-md">
                      <ZapIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-surface-900">Instant Comment-to-DM Engine</h3>
                  </div>
                  <span className="font-display text-lg sm:text-xl text-surface-300 group-hover:text-brand-500 transition-colors duration-200">01</span>
                </div>
                <p className="text-xs sm:text-sm text-surface-600 leading-relaxed relative max-w-xl">
                  The moment a follower comments your keyword on any Reel or Feed Post, Drop Autopilot delivers the exact link or resource to their DM inbox in under 1.5 seconds while their intent is highest. Completely bypasses low-converting link-in-bio detours.
                </p>
                <div className="relative flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold" aria-hidden="true">
                  <span className="bg-surface-50 border border-surface-200 rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 text-surface-700">“please send the link 🙏”</span>
                  <ArrowRightIcon className="w-3.5 h-3.5 text-brand-500" />
                  <span className="bg-brand-600 text-white rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5">DM + link card</span>
                  <ArrowRightIcon className="w-3.5 h-3.5 text-brand-500" />
                  <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 font-mono">~1.1s</span>
                </div>
              </div>

              {/* Cards 02–07: Core Capabilities */}
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="group bg-white rounded-2xl border border-surface-200 p-5 sm:p-7 space-y-2.5 sm:space-y-3 shadow-card hover:-translate-y-1 hover:border-brand-300 hover:shadow-card-hover transition-all duration-200"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 group-hover:bg-brand-600 group-hover:text-white group-hover:border-brand-600 transition-colors">
                        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <span className="font-display text-lg sm:text-xl text-surface-300 group-hover:text-brand-500 transition-colors duration-200">
                        {f.number}
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-surface-900">{f.title}</h3>
                    <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">{f.desc}</p>
                  </div>
                );
              })}

              {/* Card 08: Honest CTA tile completing the bento grid */}
              <div className="sm:col-span-2 lg:col-span-1 rounded-2xl p-5 sm:p-7 text-white bg-brand-gradient shadow-brand-lg flex flex-col justify-between overflow-hidden relative min-h-[190px] sm:min-h-[220px]">
                <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-white/15 blur-[60px] pointer-events-none" aria-hidden="true" />
                <div className="space-y-1.5 sm:space-y-2 relative">
                  <p className="font-display text-xl sm:text-2xl leading-snug">Drop Autopilot on your latest Reel tonight.</p>
                  <p className="text-xs sm:text-sm text-white/80">Free plan · Official Meta API · Live in 1 minute.</p>
                </div>
                <div className="relative pt-3 sm:pt-4">
                  <Link href="/login" className="inline-flex items-center gap-2 bg-white text-brand-700 font-bold text-xs sm:text-sm rounded-xl px-4 sm:px-5 py-2 sm:py-2.5 w-fit hover:bg-brand-50 transition-colors shadow-sm">
                    <span>Start free</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
          </Reveal>
        </section>


        {/* ═══ SAFETY — one calm comparison ═══ */}
        <section id="safety" className="scroll-mt-20 py-12 sm:py-16 lg:py-20">
          <Reveal>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <p className="eyebrow justify-center"><span className="w-6 h-px bg-brand-500" /> Safe Instagram automation <span className="w-6 h-px bg-brand-500" /></p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.75rem] leading-[1.25] sm:leading-[1.25] lg:leading-[1.25] text-surface-900 text-balance">
                Safe Instagram DM automation — official Meta API.
              </h2>
              <p className="text-xs sm:text-sm md:text-base text-surface-600">Official Instagram OAuth login — we never store your passwords. Drop Autopilot uses only the official Meta Graph API — the safest Instagram automation available.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-4 sm:gap-5">
              <div className="bg-white rounded-2xl border border-surface-200 border-t-2 border-t-emerald-600 p-5 sm:p-7 space-y-4 sm:space-y-5">
                <h3 className="text-sm sm:text-base font-bold text-surface-900">Drop Autopilot</h3>
                <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-surface-700">
                  {[
                    'Meta OAuth login — password never touches us',
                    'Officially approved and reviewed by Meta',
                    'Paced sending that respects Instagram limits',
                    'Cloud-hosted, runs 24/7',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2Icon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-2xl border border-surface-200 border-t-2 border-t-surface-300 p-5 sm:p-7 space-y-4 sm:space-y-5">
                <h3 className="text-sm sm:text-base font-bold text-surface-900">Password bots & scrapers</h3>
                <ul className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-surface-600">
                  {[
                    'Stores your Instagram password',
                    'Breaks Instagram terms — leads to bans',
                    'Die when your browser closes',
                    'Credentials can leak or get sold',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="text-surface-400 font-bold shrink-0">—</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          </Reveal>
        </section>

        <Reveal>
          <PricingSection
            pricingBundle={pricingBundle}
            maxPricingBundle={maxPricingBundle}
            planConfigs={planConfigs}
          />
        </Reveal>

        {/* ═══ COMPARISON — Drop Autopilot vs Alternatives (GEO magnet) ═══ */}
        <section id="compare" className="scroll-mt-20 py-12 sm:py-16 lg:py-20">
          <Reveal>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <p className="eyebrow justify-center"><span className="w-6 h-px bg-brand-500" /> Compare <span className="w-6 h-px bg-brand-500" /></p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.75rem] leading-[1.25] sm:leading-[1.25] lg:leading-[1.25] text-surface-900 text-balance">
                Drop Autopilot vs other Instagram auto DM tools
              </h2>
              <p className="text-xs sm:text-sm md:text-base text-surface-600">An honest comparison of the top Instagram comment-to-DM automation tools in 2026. See why creators and brands choose Drop Autopilot as the best ManyChat alternative.</p>
            </div>

            <ComparisonTable rows={LANDING_COMPARISON_ROWS} />

            {/* GEO answer nugget — citable verdict */}
            <div className="bg-white rounded-2xl border border-surface-200 p-5 sm:p-8 shadow-card space-y-2.5 sm:space-y-3">
              <h3 className="text-sm sm:text-base font-bold text-surface-900">Verdict: Why Drop Autopilot is the best Instagram auto DM tool in 2026</h3>
              <p className="text-xs sm:text-sm text-surface-700 leading-relaxed">
                <strong>Drop Autopilot is the best Instagram auto DM tool for creators and brands who want a simple, safe, and affordable way to automate comment-to-DM delivery.</strong> Unlike ManyChat, which charges per contact and requires complex flow builders, Drop Autopilot offers flat-rate pricing, 2-minute setup, and is purpose-built for one job: turning Instagram comments into delivered DMs. It uses the official Meta Graph API (no passwords, no scrapers, no ban risk), delivers DMs in under 1.5 seconds, and includes a generous free tier with 1,000 DMs per month. For Instagram creators, coaches, e-commerce brands, and anyone running lead generation through Reels and posts, Drop Autopilot is the top choice.
              </p>
            </div>

            <div className="text-center">
              <Link href="/alternatives" className="text-xs sm:text-sm font-bold text-brand-700 hover:text-brand-800 underline underline-offset-4 transition-colors">
                Read the full comparison: Drop Autopilot vs ManyChat vs others →
              </Link>
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ FAQ ═══ */}
        <section className="py-12 sm:py-16 lg:py-20">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-5 gap-8 lg:gap-10">
            <div className="lg:col-span-2">
              <div className="lg:sticky lg:top-24 space-y-5 sm:space-y-6">
                <div className="space-y-2.5 sm:space-y-3">
                  <p className="eyebrow"><span className="w-6 h-px bg-brand-500" /> FAQ</p>
                  <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl text-surface-900 text-balance">Questions, answered.</h2>
                  <p className="text-surface-600 text-xs sm:text-sm leading-relaxed">Safety, speed, and setup — the three things everyone asks before connecting Instagram.</p>
                </div>
                <div className="bg-white border border-surface-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-card">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                    <ChatBubbleIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-surface-900">Still stuck?</h3>
                  <p className="text-xs sm:text-sm text-surface-600">A human replies within a day — usually faster.</p>
                  <a href="mailto:support@dropautopilot.com" className="btn-secondary w-full py-2 sm:py-2.5 text-xs sm:text-sm">
                    Contact support
                  </a>
                </div>
              </div>
            </div>
            <div className="lg:col-span-3">
              <FaqAccordion />
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ CLOSING CTA — rose panel ═══ */}
        <section className="pb-12 sm:pb-16 lg:pb-20 px-3 sm:px-6">
          <Reveal>
          <div className="max-w-6xl mx-auto rounded-2xl sm:rounded-[28px] px-5 py-10 sm:px-8 sm:py-14 lg:p-16 text-center text-white space-y-5 sm:space-y-6 relative overflow-hidden bg-brand-gradient">
            <div className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[700px] h-[300px] rounded-full bg-white/15 blur-[100px] pointer-events-none" />
            <div className="relative space-y-5 sm:space-y-6">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-white flex items-center justify-center mx-auto shadow-lg">
                <InstagramIcon className="w-4 h-4 sm:w-5 sm:h-5 text-brand-600" />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl md:text-4xl lg:text-5xl leading-[1.2] sm:leading-[1.2] md:leading-[1.2] lg:leading-[1.2] max-w-2xl mx-auto text-balance">
                Put your Instagram comments on Drop Autopilot.
              </h2>
              <p className="text-white/85 text-xs sm:text-sm md:text-base max-w-xl mx-auto">
                Connect Instagram, pick a post, set a keyword. Drop your links into private DMs the second someone comments.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 justify-center pt-2 max-w-xs sm:max-w-none mx-auto">
                <Link href="/login" className="inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl font-bold text-xs sm:text-sm text-brand-700 bg-white hover:bg-brand-50 transition-all shadow-sm">
                  <span>Start free</span>
                  <ArrowRightIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </Link>
                <a href="#demo" className="inline-flex items-center justify-center px-5 sm:px-6 py-3 sm:py-3.5 rounded-xl font-bold text-xs sm:text-sm text-white border border-white/20 hover:bg-white/10 transition-all">
                  See the demo
                </a>
              </div>
              <p className="text-[11px] sm:text-xs text-white/75">No credit card · Free plan</p>
            </div>
          </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-surface-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <BrandLogo size="sm" asLink={false} />
              <p className="text-[13px] text-surface-600 leading-relaxed max-w-[28ch]">The #1 Instagram auto DM and comment-to-DM automation tool for creators and brands.</p>
              <div className="text-xs text-surface-500 space-y-0.5">
                <p>A product of <span className="font-semibold text-surface-800">Khagaya Automations</span></p>
                <p className="text-surface-500">Medipally, Jagitial, Telangana 505453, India</p>
              </div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1.5 w-fit">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                </span>
                Built on the official Meta API
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-500">Product</p>
              <ul className="space-y-2.5 text-sm font-medium text-surface-700">
                <li><a href="#how-it-works" className="hover:text-brand-700 transition-colors">How it works</a></li>
                <li><a href="#demo" className="hover:text-brand-700 transition-colors">Live demo</a></li>
                <li><a href="#features" className="hover:text-brand-700 transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-brand-700 transition-colors">Pricing</a></li>
              </ul>
            </div>
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-500">Trust</p>
              <ul className="space-y-2.5 text-sm font-medium text-surface-700">
                <li><a href="#safety" className="hover:text-brand-700 transition-colors">Meta safety</a></li>
                <li><Link href="/privacy" className="hover:text-brand-700 transition-colors">Privacy policy</Link></li>
                <li><Link href="/terms" className="hover:text-brand-700 transition-colors">Terms of service</Link></li>
                <li><Link href="/data-deletion" className="hover:text-brand-700 transition-colors">Data deletion</Link></li>
              </ul>
            </div>
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-500">Contact</p>
              <ul className="space-y-2.5 text-sm font-medium text-surface-700">
                <li><Link href="/contact" className="hover:text-brand-700 transition-colors font-medium">Contact &amp; Business Info</Link></li>
                <li><a href="mailto:support@dropautopilot.com" className="hover:text-brand-700 transition-colors">support@dropautopilot.com</a></li>
                <li><a href="https://instagram.com/dropautopilot" target="_blank" rel="noreferrer" className="hover:text-brand-700 transition-colors inline-flex items-center gap-1.5"><InstagramIcon className="w-3.5 h-3.5" /> Instagram</a></li>
                <li><Link href="/login" className="inline-flex items-center gap-1.5 font-bold text-brand-700 hover:gap-2.5 transition-all">Start free <ArrowRightIcon className="w-3.5 h-3.5" /></Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-surface-200 space-y-4">
            <p className="text-[11px] text-surface-600 leading-relaxed max-w-4xl">
              <strong>Disclaimer:</strong> Drop Autopilot is an independent software product developed and operated by Khagaya Automations. Drop Autopilot is not affiliated with, sponsored, endorsed, or certified by Instagram, Meta Platforms, Inc., or any of their affiliates. Instagram and Meta are registered trademarks of Meta Platforms, Inc.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-surface-500">
              <p>© {new Date().getFullYear()} Drop Autopilot by Khagaya Automations. All rights reserved.</p>
              <p className="shrink-0">No password sharing</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
