import Link from 'next/link';
import {
  SparklesIcon,
  InstagramIcon,
  ZapIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ShieldAlertIcon,
  TrendingUpIcon,
  UsersIcon,
  SendIcon,
  MetaIcon,
  ChatBubbleIcon,
  LockIcon,
  BarChartIcon,
  StarIcon,
  PlayIcon,
} from '../components/icons';
import dynamic from 'next/dynamic';
import FaqAccordion from '../components/FaqAccordion';
import LandingNav from '../components/landing/LandingNav';
import PricingSection from '../components/landing/PricingSection';

const PhoneDemoAnimation = dynamic(
  () => import('../components/landing/PhoneDemoAnimation'),
  {
    ssr: true,
    loading: () => (
      <div className="w-full max-w-sm sm:max-w-md mx-auto aspect-[9/18.5] rounded-[48px] bg-surface-100/50 border border-surface-200/80 animate-pulse flex items-center justify-center text-surface-400 text-xs font-semibold">
        Loading Interactive Demo...
      </div>
    ),
  }
);

/* ─── Background Grid & Ambient Motifs ────────────────────────── */
function AmbientBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
      {/* Subtle Dot Grid */}
      <svg className="absolute inset-0 w-full h-full text-brand-950/[0.04]" aria-hidden="true">
        <defs>
          <pattern id="dot-pattern" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1.5" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dot-pattern)" />
      </svg>

      {/* Warm Ambient Radial Orbs */}
      <div
        className="absolute -top-40 right-[-10%] w-[750px] h-[750px] rounded-full blur-[120px] opacity-70"
        style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.14) 0%, rgba(168,85,247,0.08) 50%, transparent 70%)' }}
      />
      <div
        className="absolute top-[40%] left-[-15%] w-[650px] h-[650px] rounded-full blur-[140px] opacity-60"
        style={{ background: 'radial-gradient(circle, rgba(236,72,153,0.1) 0%, rgba(99,102,241,0.06) 60%, transparent 80%)' }}
      />
      <div
        className="absolute bottom-10 right-[-5%] w-[600px] h-[600px] rounded-full blur-[130px] opacity-50"
        style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.08) 0%, rgba(99,102,241,0.05) 50%, transparent 75%)' }}
      />
    </div>
  );
}

/* ─── Metric Card Items ───────────────────────────────────────── */
const METRICS = [
  { value: '1,000,000+', label: 'Automated DMs Delivered', sub: '24/7 on autopilot', icon: SendIcon, color: 'text-brand-600', bg: 'bg-brand-50' },
  { value: '250+', label: 'Creators & Brands', sub: 'Educators, e-comm & influencers', icon: UsersIcon, color: 'text-accent-violet', bg: 'bg-violet-50' },
  { value: '+340%', label: 'Higher Click-Through Rate', sub: 'Compared to link-in-bio', icon: TrendingUpIcon, color: 'text-accent-emerald', bg: 'bg-emerald-50' },
  { value: '< 1.5s', label: 'Average Delivery Time', sub: 'Instant while interest is peak', icon: ZapIcon, color: 'text-amber-600', bg: 'bg-amber-50' },
];

/* ─── Bento Grid Features ─────────────────────────────────────── */
const FEATURES = [
  {
    icon: ZapIcon,
    title: 'Instant < 1.5s DM Response',
    desc: 'Send private links the instant a follower comments. Catches their buying intent while they are actively looking at your post.',
    badge: 'Real-Time',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    accentBg: 'bg-amber-500/10 text-amber-600',
  },
  {
    icon: ShieldCheckIcon,
    title: '100% Meta Compliant & Ban-Proof',
    desc: 'Built strictly on the official Meta Instagram Graph API with OAuth 2.0. We never see your password and your account is 100% protected.',
    badge: 'Official API',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    accentBg: 'bg-accent-emerald/10 text-accent-emerald',
  },
  {
    icon: ChatBubbleIcon,
    title: 'Smart Keyword Detection',
    desc: 'Detects keywords inside full sentences (e.g. "Can you please send me the LINK?"), handles uppercase/lowercase, emojis, and typos.',
    badge: 'AI Smart',
    badgeColor: 'bg-brand-50 text-brand-700 border-brand-200',
    accentBg: 'bg-brand-500/10 text-brand-600',
  },
  {
    icon: InstagramIcon,
    title: 'Reels, Posts & Carousels',
    desc: 'Launch automated triggers on your viral Reels, feed posts, promotional carousels, or product launches with one click.',
    badge: 'Universal',
    badgeColor: 'bg-pink-50 text-pink-700 border-pink-200',
    accentBg: 'bg-pink-500/10 text-pink-600',
  },
  {
    icon: BarChartIcon,
    title: 'Live Analytics & Tracking',
    desc: 'Monitor exact DM delivery counts, active campaign triggers, and conversion metrics in real time from your studio dashboard.',
    badge: 'Insights',
    badgeColor: 'bg-violet-50 text-violet-700 border-violet-200',
    accentBg: 'bg-violet-500/10 text-violet-600',
  },
  {
    icon: LockIcon,
    title: '24/7 Cloud Background Engine',
    desc: 'Zero browser extensions or software running on your computer. AutoDM operates seamlessly on high-speed cloud servers 24 hours a day.',
    badge: 'Cloud Hosted',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    accentBg: 'bg-sky-500/10 text-sky-600',
  },
];


/* ─── Creator Testimonials Data ───────────────────────────────── */
const TESTIMONIALS = [
  {
    name: 'Elena Rostova',
    handle: '@elenacreates',
    followers: '142K Followers',
    role: 'Digital Course Creator',
    avatarGradient: 'from-pink-500 via-rose-500 to-yellow-500',
    quote: 'Before DropAutopilot, I was spending 3 hours every evening manually sending links. Now my DM funnel works in under 2 seconds while I sleep.',
    metric: '+$14.2K launch revenue',
  },
  {
    name: 'Marcus Vance',
    handle: '@vancefitness',
    followers: '88K Followers',
    role: 'Fitness Coach & Trainer',
    avatarGradient: 'from-blue-600 via-indigo-500 to-violet-600',
    quote: 'My engagement to sales conversion tripled in 30 days. When someone comments "PLAN", they get the workout guide in their DM instantly.',
    metric: '3.4x lead conversion',
  },
  {
    name: 'Aria Chen',
    handle: '@ariadesignstudio',
    followers: '210K Followers',
    role: 'E-Commerce Brand Owner',
    avatarGradient: 'from-amber-400 via-orange-500 to-rose-500',
    quote: 'We ran a reel promo with the keyword "SUMMER". Drop Autopilot dished out 8,500 discount codes in 48 hours without a single glitch or account warning.',
    metric: '28% checkout conversion',
  },
];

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
    <div className="min-h-screen antialiased text-surface-900 relative" style={{ backgroundColor: '#FAFAF8' }}>
      
      {/* ── Background Grid & Ambient Glows ────────────────────── */}
      <AmbientBackground />

      {/* ── Top Navigation Bar ──────────────────────────────────── */}
      <LandingNav />

      {/* ── Main Content ────────────────────────────────────────── */}
      <main>

        {/* ══════════════════════════════════════════════════════ */}
        {/* HERO SECTION (Centered, High-Impact & Clean)          */}
        {/* ══════════════════════════════════════════════════════ */}
        <section className="relative overflow-hidden pt-14 pb-16 lg:pt-24 lg:pb-28">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8 animate-fade-in-up">
            
            {/* Meta Verified Partner Pill Badge */}
            <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/90 backdrop-blur-md border border-surface-200 shadow-xs text-surface-700 text-xs font-semibold hover:border-brand-300 hover:shadow-brand-sm transition-all hover:scale-[1.02]">
              <MetaIcon className="w-4 h-4 text-[#0081FB] shrink-0" />
              <span className="font-semibold text-surface-800">Official Meta Graph API Integration</span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-surface-300 hidden sm:inline">·</span>
              <span className="text-brand-600 font-mono font-bold hidden sm:inline">100% Account Safety</span>
            </div>

            {/* Primary High-Impact Headline */}
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.1] text-surface-900 max-w-4xl mx-auto">
              Turn Instagram comments into{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-600 via-accent-violet to-accent-pink">
                paying customers
              </span>{' '}
              on autopilot.
            </h1>

            {/* High-Converting Subtitle */}
            <p className="text-base sm:text-xl text-surface-600 leading-relaxed max-w-2xl mx-auto font-normal">
              Stop losing 80% of buyers to "link in bio" friction. <strong className="text-surface-900 font-semibold">Drop Autopilot</strong> instantly dispatches your checkout links, lead magnets, and coupon codes via private DM the moment someone comments.
            </p>

            {/* Action CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <Link
                href="/login"
                className="btn-brand px-8 py-3.5 text-sm sm:text-base font-bold w-full sm:w-auto shadow-brand-md hover:shadow-glow-brand group hover:scale-[1.02] transition-all"
              >
                <span>Start Automating Free</span>
                <ArrowRightIcon className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <a
                href="#demo"
                className="btn-secondary px-7 py-3.5 text-sm sm:text-base font-bold w-full sm:w-auto flex items-center justify-center gap-2 group hover:bg-surface-50 transition-all shadow-xs"
              >
                <PlayIcon className="w-3.5 h-3.5 text-brand-600 fill-brand-600 group-hover:scale-110 transition-transform" />
                <span>Try Interactive Simulator</span>
              </a>
            </div>

            {/* Social Proof & Rating Trust Strip */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <div className="flex -space-x-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-500 to-rose-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold shadow-xs">E</div>
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 border-2 border-white flex items-center justify-center text-white text-xs font-bold shadow-xs">M</div>
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-400 to-rose-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold shadow-xs">A</div>
                <div className="w-8 h-8 rounded-full bg-brand-600 border-2 border-white flex items-center justify-center text-white text-[10px] font-extrabold shadow-xs">+250</div>
              </div>
              <div className="flex items-center gap-2 text-xs text-surface-600 font-medium">
                <div className="flex text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <StarIcon key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="font-bold text-surface-900">4.9 / 5</span>
                <span className="text-surface-300">·</span>
                <span>Trusted by 250+ top creators & brands</span>
              </div>
            </div>

            {/* 4 Trust Proof Badges Row */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-3 text-xs text-surface-600">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 border border-surface-200/90 shadow-xs font-medium">
                <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald shrink-0" />
                <span>Official Meta Graph API</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 border border-surface-200/90 shadow-xs font-medium">
                <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald shrink-0" />
                <span>100% Ban-Proof & Safe</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 border border-surface-200/90 shadow-xs font-medium">
                <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald shrink-0" />
                <span>Free Plan Forever</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/85 border border-surface-200/90 shadow-xs font-medium">
                <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald shrink-0" />
                <span>No Credit Card Required</span>
              </div>
            </div>

          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* METRICS & PROOF STRIP                                 */}
        {/* ══════════════════════════════════════════════════════ */}
        <section className="py-10 border-y border-surface-200/80 bg-white/70 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {METRICS.map((metric) => {
                const Icon = metric.icon;
                return (
                  <div
                    key={metric.label}
                    className="glass-card p-5 flex flex-col justify-between hover:-translate-y-0.5 transition-all duration-200"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-9 h-9 rounded-xl ${metric.bg} flex items-center justify-center ${metric.color} shadow-xs`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold text-accent-emerald bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                        Verified
                      </span>
                    </div>
                    <div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
                        {metric.value}
                      </div>
                      <div className="text-xs font-bold text-surface-800 mt-1">{metric.label}</div>
                      <div className="text-xs text-surface-500 mt-0.5">{metric.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* INTERACTIVE MOBILE PHONE DEMO                         */}
        {/* ══════════════════════════════════════════════════════ */}
        <section id="demo" className="scroll-mt-20 py-20 lg:py-28 relative">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shadow-xs">
                <ShieldCheckIcon className="w-3.5 h-3.5 text-accent-emerald" />
                <span>100% Account Safety Guaranteed</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
                See How DropAutopilot Works in Real Time
              </h2>
              <p className="text-sm sm:text-base text-surface-600 leading-relaxed">
                Watch how a follower comments on your Reel, receives an instant private direct message, and taps your link &mdash; with zero account risk.
              </p>
            </div>

            {/* Mobile Phone Demo Animation */}
            <PhoneDemoAnimation />
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* 3-STEP HOW IT WORKS                                   */}
        {/* ══════════════════════════════════════════════════════ */}
        <section id="how-it-works" className="scroll-mt-20 py-20 lg:py-28 bg-white/70 border-t border-surface-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold shadow-xs">
                3-Step Setup
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
                Launch your first automation in under 2 minutes
              </h2>
              <p className="text-sm sm:text-base text-surface-600">
                No technical skills, coding, or complex webhook configurations required. Connect and go live immediately.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6 relative">
              {/* Step 1 */}
              <div className="glass-card p-7 space-y-5 relative hover:-translate-y-1 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center text-white shadow-brand-md">
                    <InstagramIcon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-surface-200 font-mono">01</span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-surface-900">1. Connect Instagram</h3>
                  <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">
                    Log in with official Meta OAuth in 1 click. Zero password sharing and guaranteed 100% account safety.
                  </p>
                </div>
                <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                  ✓ 10-Second Auth
                </span>
              </div>

              {/* Step 2 */}
              <div className="glass-card p-7 space-y-5 relative hover:-translate-y-1 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center text-white shadow-brand-md">
                    <ZapIcon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-surface-200 font-mono">02</span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-surface-900">2. Pick Post &amp; Keyword</h3>
                  <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">
                    Select any Reel, Carousel, or Feed post and specify your trigger keyword (e.g. "LINK" or "DISCOUNT").
                  </p>
                </div>
                <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold">
                  # Any Keyword
                </span>
              </div>

              {/* Step 3 */}
              <div className="glass-card p-7 space-y-5 relative hover:-translate-y-1 transition-all duration-200">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center text-white shadow-brand-md">
                    <SendIcon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-surface-200 font-mono">03</span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-surface-900">3. Automate 24/7</h3>
                  <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">
                    When followers comment, DropAutopilot instantly dispatches your direct message with your links and promo codes.
                  </p>
                </div>
                <span className="badge bg-violet-50 text-accent-violet border border-violet-200 text-xs font-semibold">
                  ⚡ &lt; 1.5s Delivery
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* CORE FEATURES GRID                                    */}
        {/* ══════════════════════════════════════════════════════ */}
        <section id="features" className="scroll-mt-20 py-20 lg:py-28 relative">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold shadow-xs">
                Built for High Conversion
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
                Everything you need to turn comments into revenue
              </h2>
              <p className="text-sm sm:text-base text-surface-600">
                Engineered specifically for creators, digital educators, agencies, and e-commerce brands.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="glass-card p-6 space-y-4 hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className={`w-10 h-10 rounded-xl ${feat.accentBg} flex items-center justify-center shadow-xs`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className={`badge ${feat.badgeColor} text-[11px] font-semibold`}>
                          {feat.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-surface-900">{feat.title}</h3>
                      <p className="text-xs sm:text-sm text-surface-600 leading-relaxed">{feat.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* SAFETY & COMPARISON TABLE (High Contrast WCAG AA)     */}
        {/* ══════════════════════════════════════════════════════ */}
        <section id="safety" className="scroll-mt-20 py-20 lg:py-28 bg-white/70 border-t border-surface-200/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-xs">
                Account Protection Guarantee
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
                Official Meta API vs. Dangerous Scraping Bots
              </h2>
              <p className="text-sm sm:text-base text-surface-600">
                Never risk your hard-earned Instagram account with unapproved tools or password-stealing browser extensions.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
              {/* DropAutopilot Card */}
              <div className="glass-card p-7 space-y-6 border-l-4 border-l-accent-emerald bg-white shadow-card-hover">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-accent-emerald/10 text-accent-emerald flex items-center justify-center shrink-0">
                    <ShieldCheckIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-surface-900">DropAutopilot (Official Meta Partner)</h3>
                    <p className="text-xs text-accent-emerald font-bold">100% Account Safety · Zero Ban Risk</p>
                  </div>
                </div>

                <ul className="space-y-3 text-xs sm:text-sm text-surface-800">
                  {[
                    'Zero password sharing (official Meta OAuth 2.0)',
                    'Approved & reviewed by Meta Developer Team',
                    'Built-in rate limiting adheres to Instagram TOS',
                    'Runs 24/7 on secure cloud infrastructure',
                    '100% ban-proof account protection guarantee',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2Icon className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Risky Bots Card (High-Contrast & Clear) */}
              <div className="glass-card p-7 space-y-6 border-l-4 border-l-rose-500 bg-rose-50/40 border-surface-200 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <ShieldAlertIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-surface-900">Unofficial Bots &amp; Scrapers</h3>
                    <p className="text-xs text-rose-600 font-bold">High Ban Risk · Violates Meta TOS</p>
                  </div>
                </div>

                <ul className="space-y-3 text-xs sm:text-sm text-surface-700">
                  {[
                    'Require giving away your Instagram password',
                    'Violates Instagram Terms of Service',
                    'Frequent shadowbans & permanent account suspensions',
                    'Stops working the moment your browser closes',
                    'Security leak risk for your account credentials',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="text-rose-600 font-bold shrink-0">✕</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* CREATOR TESTIMONIALS (Upgraded Social Proof & Avatars) */}
        {/* ══════════════════════════════════════════════════════ */}
        <section className="py-20 lg:py-28 relative">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold shadow-xs">
                Creator Love
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-surface-900 tracking-tight">
                Trusted by 250+ creators &amp; brands
              </h2>
              <p className="text-sm sm:text-base text-surface-600">
                See how creators are scaling conversions and saving hours of manual work every week.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {TESTIMONIALS.map((t) => (
                <div
                  key={t.handle}
                  className="glass-card p-6 space-y-4 flex flex-col justify-between hover:-translate-y-1 transition-all duration-200"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-amber-400" aria-label="5 out of 5 stars rating">
                      {[...Array(5)].map((_, i) => (
                        <StarIcon key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-xs sm:text-sm text-surface-700 leading-relaxed italic">
                      "{t.quote}"
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-surface-100 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-full bg-gradient-to-tr ${t.avatarGradient} p-[1.5px] shrink-0`}>
                        <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-xs font-bold text-surface-900">
                          {t.name[0]}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-surface-900 flex items-center gap-1">
                          {t.name}
                          <span className="w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[7px] flex items-center justify-center font-bold">✓</span>
                        </div>
                        <div className="text-[11px] text-surface-500">{t.handle} · {t.followers}</div>
                      </div>
                    </div>
                    <span className="badge bg-emerald-50 text-accent-emerald border border-emerald-200 text-[10px] font-bold">
                      {t.metric}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* PRICING SECTION (Interactive Billing Switch)          */}
        {/* ══════════════════════════════════════════════════════ */}
        <PricingSection discountPercent={discountPercent} baseMonthlyUsd={baseMonthlyUsd} />

        {/* ══════════════════════════════════════════════════════ */}
        {/* FAQ ACCORDION                                         */}
        {/* ══════════════════════════════════════════════════════ */}
        <section className="py-20 lg:py-28 relative">
          <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center space-y-3">
              <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold shadow-xs">
                FAQ
              </span>
              <h2 className="text-3xl font-extrabold text-surface-900 tracking-tight">
                Frequently Asked Questions
              </h2>
              <p className="text-sm text-surface-600">
                Everything you need to know about DropAutopilot safety, Meta compliance, and setup.
              </p>
            </div>
            <FaqAccordion />
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* CLOSING HIGH-IMPACT CTA                               */}
        {/* ══════════════════════════════════════════════════════ */}
        <section className="py-20 lg:py-28 relative overflow-hidden bg-brand-gradient text-white">
          {/* Ambient Glows */}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-purple-900/20 blur-3xl pointer-events-none" />

          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8 relative z-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-semibold shadow-xs">
              <SparklesIcon className="w-4 h-4 text-amber-300" />
              <span>Join 250+ Creators Automating Right Now</span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Ready to automate your Instagram growth?
            </h2>

            <p className="text-base sm:text-lg text-white/85 max-w-xl mx-auto leading-relaxed">
              Start turning every single comment into a direct message, link tap, and customer — in less than 2 minutes.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5 justify-center pt-2">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-sm text-brand-700 bg-white hover:bg-brand-50 shadow-xl transition-all hover:scale-105 cursor-pointer"
              >
                <span>Get Started Free Now</span>
                <ArrowRightIcon className="w-4 h-4" />
              </Link>
              <a
                href="#demo"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm text-white bg-white/10 border border-white/25 hover:bg-white/20 backdrop-blur-md transition-all cursor-pointer"
              >
                <span>Test Simulator</span>
              </a>
            </div>

            <p className="text-xs text-white/75 pt-1">
              No credit card required · Free plan forever · 100% Meta compliant
            </p>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="border-t border-surface-200/80 py-10 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center shadow-brand-sm">
                <SparklesIcon className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-sm font-extrabold text-surface-900">Drop Autopilot</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-surface-600 font-medium">
              <Link href="/privacy" className="hover:text-surface-900 transition-colors">
                Privacy Policy
              </Link>
              <Link href="/privacy" className="hover:text-surface-900 transition-colors">
                Terms of Service
              </Link>
              <a
                href="mailto:support@dropautopilot.com"
                className="hover:text-surface-900 transition-colors"
              >
                Contact Support
              </a>
              <a
                href="https://instagram.com/dropautopilot"
                target="_blank"
                rel="noreferrer"
                className="hover:text-surface-900 transition-colors flex items-center gap-1"
              >
                <InstagramIcon className="w-3.5 h-3.5" />
                <span>Instagram</span>
              </a>
            </div>

            <p className="text-xs text-surface-400">
              © {new Date().getFullYear()} Drop Autopilot. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
