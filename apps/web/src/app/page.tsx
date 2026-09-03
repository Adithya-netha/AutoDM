import Link from 'next/link';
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
} from '@/components/icons';
import dynamic from 'next/dynamic';
import FaqAccordion from '@/components/FaqAccordion';
import LandingNav from '@/components/landing/LandingNav';
import PricingSection from '@/components/landing/PricingSection';
import Reveal from '@/components/Reveal';
import BrandLogo from '@/components/BrandLogo';

const PhoneDemoAnimation = dynamic(
  () => import('../components/landing/PhoneDemoAnimation'),
  {
    ssr: true,
    loading: () => (
      <div className="w-full max-w-sm mx-auto aspect-[9/18.5] rounded-[32px] bg-white border border-surface-200 animate-pulse flex items-center justify-center text-surface-400 text-xs font-semibold">
        Loading demo…
      </div>
    ),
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

/* ─── Honest capability strip (not fake vanity metrics) ───────── */
const CAPABILITIES = [
  { icon: ZapIcon, value: '< 1.5s', label: 'Comment → DM delivery', sub: 'Via official webhooks' },
  { icon: CheckCircle2Icon, value: '2 min', label: 'First automation live', sub: 'Connect, pick post, done' },
  { icon: LockIcon, value: '24/7', label: 'Cloud delivery', sub: 'No browser open needed' },
  { icon: ShieldCheckIcon, value: '0', label: 'Passwords shared', sub: 'Meta OAuth 2.0 only' },
];

/* ─── Four calm features — product truth, no rainbow cards ────── */
const FEATURES = [
  {
    icon: ZapIcon,
    title: 'Instant comment → DM',
    desc: 'The moment a follower comments your keyword, their DM lands while they are still on your post.',
  },
  {
    icon: ChatBubbleIcon,
    title: 'Forgiving keyword match',
    desc: 'Catches the keyword inside full sentences, any casing, with emojis — “please send the link” just works.',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Official Meta API only',
    desc: 'OAuth login, scoped permissions, rate-limit pacing. No passwords, no scrapers, no ban roulette.',
  },
  {
    icon: BarChartIcon,
    title: 'Delivery log per campaign',
    desc: 'Every campaign shows what fired and how many DMs went out. No vanity graphs.',
  },
];

/* ─── Practical playbooks replace fake testimonials ───────────── */
const PLAYBOOKS = [
  {
    icon: ChatBubbleIcon,
    tag: 'Lead magnets',
    title: 'Give away the guide',
    desc: 'Reel teases the free template. Comment “GUIDE” → DM delivers the Notion link instantly.',
    example: 'Keyword #GUIDE → DM + link card',
  },
  {
    icon: SendIcon,
    tag: 'Product drops',
    title: 'Drop the coupon code',
    desc: 'Launch post asks for “VIP”. Each commenter gets a private checkout code — no public coupon leaks.',
    example: 'Keyword #VIP → DM + coupon',
  },
  {
    icon: BarChartIcon,
    tag: 'Bookings',
    title: 'Fill the masterclass',
    desc: 'Promo reel offers a free seat. Comment “PASS” → DM sends the registration link + reminder.',
    example: 'Keyword #PASS → DM + booking link',
  },
];

/* ─── Mini product visual: comment in, DM out ──────────────────── */
function HeroProductCard() {
  return (
    <div className="paper-panel rounded-3xl overflow-hidden">
      {/* window chrome */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-surface-200">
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
        <div className="p-5 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-400">1 · Comment</p>
          <div className="flex items-start gap-2.5">
            <div className="ig-ring w-8 h-8 rounded-full p-[2px] shrink-0">
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[11px] font-bold text-surface-900">S</div>
            </div>
            <div className="bg-surface-50 border border-surface-200 rounded-2xl rounded-tl-md px-3 py-2 text-[13px] text-surface-800">
              Please send the <span className="font-mono font-bold text-brand-600">LINK</span> 🙏
            </div>
          </div>
          <p className="text-xs text-surface-500">on your Reel · just now</p>
        </div>
        {/* dm side */}
        <div className="p-5 space-y-3 bg-surface-50/60">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-400">2 · DM sent</p>
          <div className="bg-brand-600 text-white rounded-2xl rounded-tr-md px-3.5 py-2.5 text-[13px] leading-relaxed">
            Hey Sarah — here is your Growth Blueprint 👇
          </div>
          <div className="bg-white border border-surface-200 rounded-xl p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0">
              <SendIcon className="w-4 h-4 text-brand-600" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-surface-900 truncate">Growth Blueprint · Notion</p>
              <p className="text-[11px] text-brand-600 truncate">notion.so/blueprint-2026</p>
            </div>
          </div>
          <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
            <CheckCircle2Icon className="w-3.5 h-3.5" /> Delivered in 1.1s
          </p>
        </div>
      </div>

      <div className="px-5 py-3 border-t border-surface-200 flex items-center justify-between text-xs text-surface-500">
        <span className="flex items-center gap-1.5">
          <LockIcon className="w-3.5 h-3.5" /> Official Meta Graph API
        </span>
        <span className="font-mono font-semibold text-surface-700">trigger: #LINK</span>
      </div>
    </div>
  );
}

export default function Home() {
  const discountPercent =
    typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_PRO_YEARLY_DISCOUNT_PERCENT
      ? Number(process.env.NEXT_PUBLIC_PRO_YEARLY_DISCOUNT_PERCENT) || 20
      : 20;

  const baseMonthlyUsd =
    typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_PRO_PRICE_USD
      ? Number(process.env.NEXT_PUBLIC_PRO_PRICE_USD) || 9
      : 9;

  return (
    <div className="min-h-screen antialiased text-surface-900 relative" style={{ backgroundColor: '#FAF7F2' }}>
      <AmbientBackground />
      <LandingNav />

      <main>
        {/* ═══ HERO — editorial split, one idea per line ═══ */}
        <section className="relative pt-14 pb-14 lg:pt-24 lg:pb-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-6 animate-fade-in-up">
              <p className="eyebrow">
                <span className="w-6 h-px bg-brand-500" />
                Instagram comment → DM automation
              </p>
              <h1 className="font-display text-[2.75rem] sm:text-6xl leading-[1.04] text-surface-900">
                Every “link please” becomes a <em className="text-brand-600">delivered DM.</em>
              </h1>
              <p className="text-base sm:text-lg text-surface-600 leading-relaxed max-w-xl">
                Drop Autopilot watches your Reels and posts. When someone comments your
                keyword, it sends your link privately in about a second — no link-in-bio
                detour, no manual copy-paste.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link href="/login" className="btn-brand px-7 py-3.5 text-sm group">
                  <span>Start free</span>
                  <ArrowRightIcon className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <a href="#demo" className="btn-secondary px-7 py-3.5 text-sm">
                  See how it works
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {[
                  { icon: ShieldCheckIcon, lead: 'Official Meta API', sub: 'OAuth, no passwords' },
                  { icon: ZapIcon, lead: '~1 second delivery', sub: 'while interest peaks' },
                  { icon: CheckCircle2Icon, lead: 'Free to start', sub: 'no card required' },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <div key={t.lead} className="inline-flex items-center gap-2.5 bg-white border border-surface-200 rounded-xl pl-1.5 pr-3.5 py-1.5 shadow-card">
                      <span className="w-7 h-7 rounded-lg bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5 text-brand-600" />
                      </span>
                      <span>
                        <span className="block text-[13px] font-bold text-surface-900 leading-tight">{t.lead}</span>
                        <span className="block text-[11px] text-surface-500 leading-tight">{t.sub}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 animate-fade-in-up delay-100">
              <div className="relative">
                {/* stage: concentric ring + rose wash behind the card */}
                <div className="absolute -inset-6 -z-10" aria-hidden="true">
                  <div className="absolute inset-0 rounded-[32px] border border-brand-200/70" />
                  <div className="absolute inset-4 rounded-[24px] border border-dashed border-brand-200" />
                  <div
                    className="absolute -top-10 -right-10 w-64 h-64 rounded-full blur-[80px]"
                    style={{ background: 'radial-gradient(circle, rgba(214,41,118,0.16) 0%, transparent 65%)' }}
                  />
                </div>
                <HeroProductCard />
                {/* floating proof chips */}
                <div className="hidden sm:flex absolute -top-4 -right-3 rotate-2 items-center gap-2 bg-white border border-surface-200 rounded-xl px-3 py-2 shadow-card-hover">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span className="text-xs font-bold text-surface-900">Delivered in 1.1s</span>
                </div>
                <div className="hidden sm:flex absolute -bottom-4 -left-3 -rotate-2 items-center gap-2 bg-brand-600 rounded-xl px-3 py-2 shadow-brand-md">
                  <span className="font-mono text-xs font-bold text-white">#LINK</span>
                  <span className="text-[11px] font-semibold text-white/80">trigger matched</span>
                </div>
              </div>
              <p className="text-center text-xs text-surface-500 mt-6">
                A real flow: follower comments <span className="font-mono font-semibold text-surface-700">#LINK</span> → DM + link card in ~1s.
              </p>
            </div>
          </div>
        </section>

        {/* ═══ CAPABILITY STRIP — hairline, honest ═══ */}
        <section className="border-y border-surface-200 bg-white">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 md:divide-x divide-surface-200">
            {CAPABILITIES.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className="px-5 py-6 flex items-start gap-3.5">
                  <span className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-brand-600" />
                  </span>
                  <span>
                    <span className="block font-display text-[1.7rem] leading-none text-surface-900 tabular-nums">{c.value}</span>
                    <span className="block text-[13px] font-bold text-surface-800 mt-1.5">{c.label}</span>
                    <span className="block text-xs text-surface-500">{c.sub}</span>
                  </span>
                </div>
              );
            })}
          </div>
          </Reveal>
        </section>

        {/* ═══ HOW IT WORKS — 3 quiet steps ═══ */}
        <section id="how-it-works" className="scroll-mt-20 py-16 lg:py-24">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="max-w-xl space-y-3">
                <p className="eyebrow"><span className="w-6 h-px bg-brand-500" /> Setup · 3 steps</p>
                <h2 className="font-display text-3xl sm:text-[2.75rem] leading-tight text-surface-900 text-balance">
                  Live in three short steps.
                </h2>
              </div>
              <p className="text-surface-600 max-w-sm md:text-right md:pb-1.5">
                No code, no webhooks to configure, no browser extension. If you can post a Reel, you can automate it.
              </p>
            </div>

            <div className="relative grid md:grid-cols-3 gap-5">
              <div className="hidden md:block absolute top-12 left-[16%] right-[16%] border-t-2 border-dashed border-brand-200" aria-hidden="true" />
              {[
                { n: '01', icon: InstagramIcon, title: 'Connect Instagram', desc: 'One-click Meta OAuth. We never see or store your password.' },
                { n: '02', icon: ChatBubbleIcon, title: 'Pick post + keyword', desc: 'Choose any Reel or post, set a word like LINK or VIP.' },
                { n: '03', icon: SendIcon, title: 'Dms send themselves', desc: 'Matching comments trigger your DM + link, 24/7 on cloud.' },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.n} className="group relative bg-white p-7 pt-6 space-y-4 rounded-2xl border border-surface-200 shadow-card hover:-translate-y-1 hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 overflow-hidden">
                    <span className="absolute top-0 left-7 right-7 h-0.5 bg-brand-500 scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" aria-hidden="true" />
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-brand-md ring-4 ring-brand-100">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-display text-4xl text-brand-100 leading-none select-none">{s.n}</span>
                    </div>
                    <h3 className="text-base font-bold text-surface-900">{s.title}</h3>
                    <p className="text-sm text-surface-600 leading-relaxed">{s.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ LIVE DEMO ═══ */}
        <section id="demo" className="scroll-mt-20 py-16 lg:py-24 bg-white border-y border-surface-200">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="grid lg:grid-cols-12 gap-8 items-end max-w-5xl mx-auto">
              <div className="lg:col-span-7 space-y-3">
                <p className="eyebrow"><span className="w-6 h-px bg-brand-500" /> Live demo · loops automatically</p>
                <h2 className="font-display text-3xl sm:text-[2.75rem] leading-tight text-surface-900 text-balance">
                  Watch a comment turn into a customer.
                </h2>
                <p className="text-surface-600">One follower, one keyword, one DM — playing on loop exactly as your audience will experience it.</p>
              </div>
              <div className="lg:col-span-5">
                <div className="bg-white border border-surface-200 rounded-2xl p-5 shadow-card space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-500">What to watch for</p>
                  <ul className="space-y-2.5 text-sm text-surface-700">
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
            <div className="relative max-w-5xl mx-auto">
              <div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full blur-[110px] pointer-events-none"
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

        {/* ═══ FEATURES — calm 2×2 ═══ */}
        <section id="features" className="scroll-mt-20 py-16 lg:py-24">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3 mb-10">
              <p className="eyebrow"><span className="w-6 h-px bg-brand-500" /> What you get</p>
              <h2 className="font-display text-3xl sm:text-[2.75rem] leading-tight text-surface-900 text-balance">
                Just what you need. Nothing noisy.
              </h2>
              <p className="text-surface-600">Four capabilities, each one earning its place. Everything else stayed out.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Lead card with mini flow visual */}
              <div className="sm:col-span-2 bg-white rounded-2xl border border-surface-200 p-7 space-y-5 shadow-card hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 overflow-hidden relative">
                <div
                  className="absolute -top-16 -right-16 w-56 h-56 rounded-full blur-[70px] pointer-events-none"
                  aria-hidden="true"
                  style={{ background: 'radial-gradient(circle, rgba(214,41,118,0.14) 0%, transparent 65%)' }}
                />
                <div className="flex items-center gap-3 relative">
                  <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white shadow-brand-md">
                    <ZapIcon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-surface-900">Instant comment → DM</h3>
                </div>
                <p className="text-sm text-surface-600 leading-relaxed relative max-w-lg">
                  The moment a follower comments your keyword, their DM lands while they are still on your post — no link-in-bio detour.
                </p>
                <div className="relative flex flex-wrap items-center gap-2 text-xs font-semibold" aria-hidden="true">
                  <span className="bg-surface-50 border border-surface-200 rounded-full px-3 py-1.5 text-surface-700">“please send the link 🙏”</span>
                  <ArrowRightIcon className="w-4 h-4 text-brand-500" />
                  <span className="bg-brand-600 text-white rounded-full px-3 py-1.5">DM + link card</span>
                  <ArrowRightIcon className="w-4 h-4 text-brand-500" />
                  <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full px-3 py-1.5">~1.1s</span>
                </div>
              </div>

              {FEATURES.slice(1).map((f, i) => {
                const Icon = f.icon;
                return (
                  <div key={f.title} className="group bg-white rounded-2xl border border-surface-200 p-7 space-y-3 shadow-card hover:-translate-y-1 hover:border-brand-300 hover:shadow-card-hover transition-all duration-200">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 group-hover:bg-brand-600 group-hover:text-white group-hover:border-brand-600 transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="font-display text-xl text-surface-300">0{i + 2}</span>
                    </div>
                    <h3 className="text-base font-bold text-surface-900">{f.title}</h3>
                    <p className="text-sm text-surface-600 leading-relaxed">{f.desc}</p>
                  </div>
                );
              })}

              {/* Honest CTA tile completing the grid */}
              <div className="rounded-2xl p-7 space-y-4 text-white bg-brand-gradient shadow-brand-lg flex flex-col justify-between overflow-hidden relative">
                <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-white/15 blur-[60px] pointer-events-none" aria-hidden="true" />
                <div className="space-y-2 relative">
                  <p className="font-display text-2xl leading-snug">See it on your own post tonight.</p>
                  <p className="text-sm text-white/80">Free plan. Live in about 2 minutes.</p>
                </div>
                <Link href="/login" className="relative inline-flex items-center gap-2 bg-white text-brand-700 font-bold text-sm rounded-xl px-5 py-2.5 w-fit hover:bg-brand-50 transition-colors">
                  <span>Start free</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ PLAYBOOKS — use cases on a soft rose tint ═══ */}
        <section className="py-16 lg:py-24 bg-brand-50/70 border-y border-brand-100">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="eyebrow"><span className="w-6 h-px bg-brand-500" /> Ways to use it</p>
              <h2 className="font-display text-3xl sm:text-[2.75rem] leading-tight text-surface-900 text-balance">
                Three playbooks that pay for themselves.
              </h2>
              <p className="text-surface-600">Copy one verbatim or adapt the keyword — the mechanics are identical.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-5">
              {PLAYBOOKS.map((p, i) => {
                const Icon = p.icon;
                return (
                  <div key={p.title} className="group rounded-2xl border border-surface-200 bg-white p-6 space-y-4 shadow-card hover:-translate-y-1 hover:border-brand-300 hover:shadow-card-hover transition-all duration-200 flex flex-col">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-brand-600 text-white flex items-center justify-center shadow-brand-md">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-600 bg-brand-50 border border-brand-100 rounded-full px-2.5 py-1">{p.tag}</span>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-surface-900">{p.title} <span className="font-display font-normal text-surface-400">0{i + 1}</span></h3>
                      <p className="text-sm text-surface-600 leading-relaxed">{p.desc}</p>
                    </div>
                    <p className="text-xs font-mono text-brand-700 bg-brand-50 border border-brand-100 rounded-lg px-2.5 py-1.5 w-fit">{p.example}</p>
                    <Link href="/login" className="mt-auto inline-flex items-center gap-1.5 text-sm font-bold text-surface-900 hover:text-brand-700 hover:gap-2.5 transition-all pt-1">
                      <span>Use this playbook</span>
                      <ArrowRightIcon className="w-4 h-4" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
          </Reveal>
        </section>

        {/* ═══ SAFETY — one calm comparison ═══ */}
        <section id="safety" className="scroll-mt-20 py-16 lg:py-24">
          <Reveal>
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <p className="eyebrow justify-center"><span className="w-6 h-px bg-brand-500" /> Safety <span className="w-6 h-px bg-brand-500" /></p>
              <h2 className="font-display text-3xl sm:text-[2.75rem] leading-tight text-surface-900">
                Official API. Nothing sketchy.
              </h2>
              <p className="text-surface-600">If a tool asks for your Instagram password, close the tab. Here is the difference.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-surface-200 border-t-2 border-t-emerald-600 p-7 space-y-5">
                <h3 className="text-base font-bold text-surface-900">Drop Autopilot</h3>
                <ul className="space-y-3 text-sm text-surface-700">
                  {[
                    'Meta OAuth login — password never touches us',
                    'Reviewed Meta app, scoped permissions',
                    'Paced sending that respects Instagram limits',
                    'Cloud-hosted, runs with your laptop closed',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2Icon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-2xl border border-surface-200 border-t-2 border-t-surface-300 p-7 space-y-5">
                <h3 className="text-base font-bold text-surface-900">Password bots & scrapers</h3>
                <ul className="space-y-3 text-sm text-surface-600">
                  {[
                    'Ask for your Instagram password',
                    'Break Instagram terms — bans follow',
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
          <PricingSection discountPercent={discountPercent} baseMonthlyUsd={baseMonthlyUsd} />
        </Reveal>

        {/* ═══ FAQ ═══ */}
        <section className="py-16 lg:py-24">
          <Reveal>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-5 gap-10">
            <div className="lg:col-span-2">
              <div className="lg:sticky lg:top-24 space-y-6">
                <div className="space-y-3">
                  <p className="eyebrow"><span className="w-6 h-px bg-brand-500" /> FAQ</p>
                  <h2 className="font-display text-3xl sm:text-4xl text-surface-900 text-balance">Questions, answered.</h2>
                  <p className="text-surface-600 text-sm leading-relaxed">Safety, speed, and setup — the three things everyone asks before connecting Instagram.</p>
                </div>
                <div className="bg-white border border-surface-200 rounded-2xl p-6 space-y-3 shadow-card">
                  <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
                    <ChatBubbleIcon className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-surface-900">Still stuck?</h3>
                  <p className="text-sm text-surface-600">A human replies within a day — usually faster.</p>
                  <a href="mailto:support@dropautopilot.com" className="btn-secondary w-full py-2.5 text-sm">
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
        <section className="pb-16 lg:pb-24 px-3 sm:px-6">
          <Reveal>
          <div className="max-w-6xl mx-auto rounded-[28px] px-6 py-14 sm:p-16 text-center text-white space-y-6 relative overflow-hidden bg-brand-gradient">
            <div className="absolute -bottom-40 left-1/2 -translate-x-1/2 w-[700px] h-[300px] rounded-full bg-white/15 blur-[100px] pointer-events-none" />
            <div className="relative space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center mx-auto shadow-lg">
                <InstagramIcon className="w-5 h-5 text-brand-600" />
              </div>
              <h2 className="font-display text-3xl sm:text-5xl leading-tight max-w-2xl mx-auto">
                Stop answering “link please” by hand.
              </h2>
              <p className="text-white/85 max-w-xl mx-auto">
                Connect Instagram, pick a post, set a keyword. Your next commenter gets the DM in about a second.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <Link href="/login" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-sm text-brand-700 bg-white hover:bg-brand-50 transition-all">
                  <span>Start free</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </Link>
                <a href="#demo" className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl font-bold text-sm text-white border border-white/20 hover:bg-white/10 transition-all">
                  See the demo
                </a>
              </div>
              <p className="text-xs text-white/75">No credit card · Free plan · Cancel anytime</p>
            </div>
          </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-surface-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-4">
              <BrandLogo size="sm" asLink={false} />
              <p className="text-[13px] text-surface-600 leading-relaxed max-w-[26ch]">Comment → DM automation for Instagram creators and brands.</p>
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
                <li><a href="mailto:support@dropautopilot.com" className="hover:text-brand-700 transition-colors">support@dropautopilot.com</a></li>
                <li><a href="https://instagram.com/dropautopilot" target="_blank" rel="noreferrer" className="hover:text-brand-700 transition-colors inline-flex items-center gap-1.5"><InstagramIcon className="w-3.5 h-3.5" /> Instagram</a></li>
                <li><Link href="/login" className="inline-flex items-center gap-1.5 font-bold text-brand-700 hover:gap-2.5 transition-all">Start free <ArrowRightIcon className="w-3.5 h-3.5" /></Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 pt-6 border-t border-surface-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-surface-500">© {new Date().getFullYear()} Drop Autopilot. All rights reserved.</p>
            <p className="text-xs text-surface-500">No password sharing · Cancel anytime</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
