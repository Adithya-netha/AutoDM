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
} from '../components/icons';
import FlowingWorkflow from '../components/landing/FlowingWorkflow';
import LiveCounter from '../components/landing/LiveCounter';
import CampaignVisualizer from '../components/landing/CampaignVisualizer';
import Reveal from '../components/Reveal';
import FaqAccordion from '../components/FaqAccordion';

const METRICS = [
  { value: '1M+', label: 'DMs Delivered', desc: 'Reliably on 24/7 autopilot.', icon: SendIcon, delayClass: 'delay-100' as const },
  { value: '250+', label: 'Active Creators', desc: 'Brands, influencers & educators.', icon: UsersIcon, delayClass: 'delay-200' as const },
  { value: '+340%', label: 'Higher Click Rate', desc: 'Inboxes convert 5x better.', icon: TrendingUpIcon, delayClass: 'delay-300' as const },
  { value: '< 2.0s', label: 'Instant Delivery', desc: 'Hit them while they scroll.', icon: ZapIcon, delayClass: 'delay-400' as const },
];

const SETUP_STEPS = [
  {
    step: '1',
    title: 'Connect Account',
    body: 'Securely connect your Instagram account via official Meta Login. We never see your password.',
    delayClass: 'delay-100' as const,
  },
  {
    step: '2',
    title: 'Set Keyword',
    body: 'Select a post and choose a keyword (e.g. "LINK"). Write the private message you want to send.',
    delayClass: 'delay-200' as const,
  },
  {
    step: '3',
    title: 'Go Live',
    body: 'When followers comment your keyword, AutoDM sends your message instantly.',
    delayClass: 'delay-300' as const,
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-transparent text-slate-100 selection:bg-ig-pink/30 selection:text-white antialiased overflow-hidden relative">

      {/* Minimal Premium Grid Background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-20 pointer-events-none" />
      {/* ── Minimal Header ── */}
      <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-black/40 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-ig-yellow via-ig-pink to-ig-purple flex items-center justify-center text-white transition-transform group-hover:scale-105 shadow-md">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-white">
              AutoDM
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <a href="#flow" className="hover:text-white transition-colors">How it works</a>
            <a href="#safety" className="hover:text-white transition-colors">Safety</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="hidden md:block text-sm font-medium text-slate-400 hover:text-white transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 sm:px-5 sm:py-2 rounded-xl text-sm font-semibold text-white bg-ig-gradient hover:opacity-90 shadow-[0_0_15px_rgba(225,48,108,0.3)] transition-all hover:scale-105"
            >
              Get Started
            </Link>

            {/* Mobile Menu Toggle (pure CSS) */}
            <details className="md:hidden relative group">
              <summary className="flex justify-center items-center w-8 h-8 rounded-md hover:bg-white/10 transition-colors cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden flex flex-col justify-center items-center gap-1.5">
                  <span className="block w-5 h-0.5 bg-slate-300 rounded-full" />
                  <span className="block w-5 h-0.5 bg-slate-300 rounded-full" />
                  <span className="block w-5 h-0.5 bg-slate-300 rounded-full" />
                </span>
                <span className="hidden group-open:block text-sm font-medium text-slate-300" aria-label="Close menu">✕</span>
              </summary>
              <nav className="absolute right-0 top-10 flex flex-col items-center gap-4 px-6 py-4 w-44 rounded-xl bg-black/95 backdrop-blur-3xl border border-white/10">
                <a href="#flow" className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">How it works</a>
                <a href="#safety" className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">Safety</a>
                <a href="#pricing" className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">Pricing</a>
                <div className="w-full h-px bg-white/10 my-1"></div>
                <Link href="/login" className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">Log in</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-28 space-y-32 text-center">

        {/* ── Hero Section ── */}
        <div className="space-y-8 max-w-3xl mx-auto animate-fade-in-up relative">
          {/* Subtle glow behind hero */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full max-w-md bg-ig-glow rounded-full blur-3xl -z-10 pointer-events-none" />

          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md text-xs font-medium text-slate-200 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-ig-pink animate-pulse" />
            Official Meta Graph API Partner
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.1]">
            Turn comments into customers <span className="text-transparent bg-clip-text bg-ig-gradient block sm:inline">on autopilot.</span>
          </h1>

          <p className="text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Stop losing 80% of interested buyers to the link in your bio. AutoDM delivers private direct messages with your links, promo codes, and guides instantly.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-semibold text-base text-white bg-ig-gradient hover:opacity-90 shadow-[0_0_20px_rgba(225,48,108,0.4)] transition-all hover:scale-105"
            >
              Start for free
              <ArrowRightIcon className="w-4 h-4" />
            </Link>
            <a
              href="#flow"
              className="w-full sm:w-auto flex items-center justify-center px-8 py-3.5 rounded-xl font-semibold text-base text-white bg-white/5 hover:bg-white/10 border border-white/10 backdrop-blur-md transition-all hover:scale-105"
            >
              See how it works
            </a>
          </div>

          <div className="pt-8">
            <LiveCounter />
          </div>
        </div>

        {/* ── Flowing Workflow Visual ── */}
        <section id="flow" className="scroll-mt-24">
          <FlowingWorkflow />
        </section>

        {/* ── Metrics Bar ── */}
        <Reveal className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-left">
          {METRICS.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={`p-6 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md space-y-2 transition-all hover:bg-white/10 hover:border-ig-pink/30 hover:-translate-y-1 hover:shadow-[0_0_20px_rgba(225,48,108,0.15)] ${stat.delayClass}`}
              >
                <div className="text-3xl font-bold text-white flex items-center gap-2">
                  <span className="text-transparent bg-clip-text bg-ig-gradient">{stat.value}</span>
                  <span className="text-ig-pink"><Icon className="w-4 h-4" /></span>
                </div>
                <div className="text-sm font-medium text-slate-200">{stat.label}</div>
                <p className="text-xs text-slate-400">{stat.desc}</p>
              </div>
            );
          })}
        </Reveal>

        {/* ── How It Works (3 Steps) ── */}
        <section id="how-it-works" className="space-y-12 scroll-mt-24 text-left">
          <Reveal className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              Simple 3-step setup
            </h2>
            <p className="text-base text-slate-400">
              No complex logic or technical knowledge needed. Launch your automation in seconds.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            <div className="hidden md:block absolute top-10 left-[calc(33.33%+1.5rem)] right-[calc(33.33%+1.5rem)] h-px border-t-2 border-dashed border-ig-pink/30 z-0" />

            {SETUP_STEPS.map((s) => (
              <Reveal key={s.step} delayClass={s.delayClass}>
                <div className="p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md space-y-6 relative z-10 hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 hover:border-ig-pink/40 hover:shadow-[0_0_30px_rgba(225,48,108,0.15)] group">
                  <div className="w-12 h-12 rounded-2xl bg-ig-gradient flex items-center justify-center text-lg font-bold text-white shadow-[0_0_15px_rgba(225,48,108,0.4)] group-hover:scale-110 transition-transform duration-300">
                    {s.step}
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white mb-2">{s.title}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{s.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <CampaignVisualizer />
        </section>

        {/* ── Safety ── */}
        <section id="safety" className="space-y-10 scroll-mt-24 text-left">
          <Reveal className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              100% Meta Compliant
            </h2>
            <p className="text-base text-slate-400">
              Built on the official Instagram Graph API. No scraping, no bans, no headaches.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Reveal>
              <div className="p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md space-y-6 hover:bg-white/10 transition-all">
                <div className="flex items-center gap-3">
                  <ShieldCheckIcon className="w-6 h-6 text-ig-purple" />
                  <h3 className="text-xl font-semibold text-white">AutoDM (Official API)</h3>
                </div>
                <ul className="space-y-4 text-sm text-slate-200">
                  <li className="flex items-start gap-3"><CheckCircle2Icon className="w-5 h-5 text-emerald-400 shrink-0" /><span>Zero password sharing</span></li>
                  <li className="flex items-start gap-3"><CheckCircle2Icon className="w-5 h-5 text-emerald-400 shrink-0" /><span>Approved by Meta</span></li>
                  <li className="flex items-start gap-3"><CheckCircle2Icon className="w-5 h-5 text-emerald-400 shrink-0" /><span>Built-in rate limiting</span></li>
                  <li className="flex items-start gap-3"><CheckCircle2Icon className="w-5 h-5 text-emerald-400 shrink-0" /><span>Cloud 24/7 delivery</span></li>
                  <li className="flex items-start gap-3"><CheckCircle2Icon className="w-5 h-5 text-emerald-400 shrink-0" /><span>100% Account protection</span></li>
                </ul>
              </div>
            </Reveal>

            <Reveal delayClass="delay-100">
              <div className="p-8 rounded-2xl bg-slate-900/40 border border-red-500/10 backdrop-blur-md space-y-6 opacity-60 hover:opacity-80 transition-all">
                <div className="flex items-center gap-3">
                  <ShieldAlertIcon className="w-6 h-6 text-red-400" />
                  <h3 className="text-xl font-semibold text-slate-300">Unofficial Bots</h3>
                </div>
                <ul className="space-y-4 text-sm text-slate-400">
                  <li className="flex items-start gap-3"><span className="shrink-0 mt-0.5 text-rose-500 font-bold">✕</span><span>Require Instagram password</span></li>
                  <li className="flex items-start gap-3"><span className="shrink-0 mt-0.5 text-rose-500 font-bold">✕</span><span>High risk of shadowbans</span></li>
                  <li className="flex items-start gap-3"><span className="shrink-0 mt-0.5 text-rose-500 font-bold">✕</span><span>Spam trigger warnings</span></li>
                  <li className="flex items-start gap-3"><span className="shrink-0 mt-0.5 text-rose-500 font-bold">✕</span><span>Fail when browser closes</span></li>
                </ul>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── Pricing ── */}
        <section id="pricing" className="space-y-12 scroll-mt-24 text-left">
          <Reveal className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              Simple pricing
            </h2>
            <p className="text-base text-slate-400">
              Start for free, upgrade when you need more power.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Free Plan */}
            <Reveal delayClass="delay-100">
              <div className="p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex flex-col justify-between h-full hover:bg-white/10 transition-all">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-semibold text-white">Starter</h3>
                    <div className="mt-2 text-5xl font-bold text-white">
                      $0 <span className="text-lg font-normal text-slate-400">/ mo</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-300">Test comment automation on your newest post.</p>
                  </div>
                  <ul className="space-y-4 text-sm text-slate-200">
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-slate-400" /> 1 Active Campaign</li>
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-slate-400" /> 100 DMs / month</li>
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-slate-400" /> Meta API Protection</li>
                  </ul>
                </div>
                <Link href="/login" className="mt-8 w-full block py-3 px-4 rounded-xl font-semibold text-sm text-center text-white bg-white/10 hover:bg-white/20 transition-all border border-white/10 backdrop-blur-md">
                  Get Started
                </Link>
              </div>
            </Reveal>

            {/* Pro Plan */}
            <Reveal delayClass="delay-200">
              <div className="p-8 rounded-2xl bg-white/5 border-2 border-ig-purple/50 shadow-[0_0_30px_rgba(131,58,180,0.15)] backdrop-blur-md flex flex-col justify-between h-full relative hover:shadow-[0_0_40px_rgba(131,58,180,0.25)] transition-all">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 px-4 py-1.5 rounded-full bg-ig-gradient border border-white/20 text-white text-xs font-bold shadow-lg">
                  Recommended
                </div>
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-semibold text-white">Pro</h3>
                    <div className="mt-2 text-5xl font-bold text-white">
                      $9 <span className="text-lg font-normal text-slate-400">/ mo</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-300">Scale engagement and sales across all your content.</p>
                  </div>
                  <ul className="space-y-4 text-sm text-slate-200">
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-ig-pink" /> Unlimited Campaigns</li>
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-ig-pink" /> Unlimited DMs</li>
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-ig-pink" /> Priority Delivery Queue</li>
                    <li className="flex items-center gap-3"><CheckCircle2Icon className="w-5 h-5 text-ig-pink" /> Analytics Dashboard</li>
                  </ul>
                </div>
                <Link href="/login" className="mt-8 w-full block py-3 px-4 rounded-xl font-semibold text-sm text-center text-white bg-ig-gradient hover:opacity-90 shadow-lg transition-all hover:scale-[1.02]">
                  Upgrade to Pro
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="space-y-8 max-w-3xl mx-auto text-left">
          <Reveal className="text-center space-y-2">
            <h2 className="text-2xl font-semibold text-white tracking-tight">FAQ</h2>
          </Reveal>
          <Reveal>
            <FaqAccordion />
          </Reveal>
        </section>

        {/* ── Final CTA ── */}
        <div className="py-20 text-center space-y-8 border-t border-white/10 mt-12 relative">
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-full max-w-lg bg-ig-glow rounded-full blur-3xl -z-10 pointer-events-none opacity-50" />
          <h2 className="text-4xl font-bold tracking-tight">
            Ready to <span className="text-transparent bg-clip-text bg-ig-gradient">automate?</span>
          </h2>
          <p className="text-lg text-slate-300 max-w-lg mx-auto">
            Join creators turning comments into leads in seconds.
          </p>
          <div className="pt-4">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-semibold text-base text-white bg-ig-gradient hover:opacity-90 shadow-[0_0_20px_rgba(225,48,108,0.4)] transition-all hover:scale-105"
            >
              Start for free
              <ArrowRightIcon className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-white/10 bg-slate-950/80 backdrop-blur-xl py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <SparklesIcon className="w-4 h-4 text-white" />
              <span className="text-base font-semibold text-white">AutoDM</span>
            </div>
            <div className="flex items-center gap-6 text-sm text-slate-500">
              <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
              <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
              <a href="https://instagram.com" className="hover:text-white transition-colors" aria-label="Instagram">
                <InstagramIcon className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
