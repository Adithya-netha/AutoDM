import Link from 'next/link';
import {
  SparklesIcon,
  InstagramIcon,
  MessageCircleIcon,
  SendIcon,
  ZapIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
} from '../components/icons';

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-rose-500/30 selection:text-rose-200 antialiased overflow-hidden">
      {/* Background Ambient Glows */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-tr from-fuchsia-600/20 via-rose-500/20 to-amber-500/20 blur-[120px] pointer-events-none" />

      {/* Navigation */}
      <header className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 flex items-center justify-center text-white shadow-xl shadow-rose-500/20">
            <SparklesIcon className="w-5 h-5" />
          </div>
          <span className="text-2xl font-black tracking-tight text-white">
            Auto<span className="bg-gradient-to-r from-fuchsia-400 via-rose-400 to-amber-300 bg-clip-text text-transparent">DM</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-200 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-800 transition-all"
          >
            Sign in
          </Link>
          <Link
            href="/login"
            className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-xl shadow-rose-500/20 hover:scale-105 transition-all"
          >
            <span>Get Started</span>
            <ArrowRightIcon className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-24 text-center space-y-8">
        {/* Creator Pill Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 text-xs font-semibold text-slate-300 shadow-lg">
          <span className="flex h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          Instagram Comment-to-DM Automation for Creators
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white max-w-4xl mx-auto leading-[1.1]">
          Turn Instagram Comments into{' '}
          <span className="bg-gradient-to-r from-fuchsia-400 via-rose-400 to-amber-300 bg-clip-text text-transparent">
            Sales & Leads
          </span>{' '}
          on Autopilot.
        </h1>

        {/* Hero Subtitle */}
        <p className="text-base sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Tell followers to comment <strong className="text-slate-200">"LINK"</strong> or <strong className="text-slate-200">"GUIDE"</strong>. AutoDM sends private direct messages with your links instantly — without spam flags or manual effort.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Link
            href="/login"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl font-black text-base text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-2xl shadow-rose-500/30 hover:scale-105 transition-all"
          >
            <span>Start Free with Magic Link</span>
            <ArrowRightIcon className="w-5 h-5" />
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-4 rounded-2xl font-bold text-base text-slate-300 hover:text-white bg-slate-900/90 hover:bg-slate-850 border border-slate-800 transition-colors"
          >
            Live Creator Demo
          </Link>
        </div>

        {/* Trust Badges */}
        <div className="pt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400 font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400" />
            <span>Official Meta Graph API</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400" />
            <span>Built-in Rate Limit Throttling</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2Icon className="w-4 h-4 text-emerald-400" />
            <span>Free Tier Available</span>
          </div>
        </div>

        {/* 3-Step Feature Showcase Grid */}
        <div className="pt-16 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          {/* Step 1 */}
          <div className="p-8 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl backdrop-blur-xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20">
              <InstagramIcon className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400">Step 1</div>
            <h3 className="text-xl font-bold text-white">Connect Your Account</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Connect your Instagram Creator or Business account in 1 click via Meta Business Login with zero password sharing.
            </p>
          </div>

          {/* Step 2 */}
          <div className="p-8 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl backdrop-blur-xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-fuchsia-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/20">
              <MessageCircleIcon className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold uppercase tracking-wider text-purple-400">Step 2</div>
            <h3 className="text-xl font-bold text-white">Set Your Keyword</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Pick any post or reel from your feed. Set a trigger keyword like <span className="font-mono text-slate-200 font-semibold">#LINK</span> or <span className="font-mono text-slate-200 font-semibold">#TEMPLATE</span>.
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-8 rounded-3xl bg-slate-900/70 border border-slate-800 shadow-xl backdrop-blur-xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
              <SendIcon className="w-6 h-6" />
            </div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">Step 3</div>
            <h3 className="text-xl font-bold text-white">Auto-DM on Autopilot</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              When followers comment, our automated pipeline sends your Private Reply DM instantly with your links and templates.
            </p>
          </div>
        </div>

        {/* Pricing / Plan Teaser */}
        <div className="pt-16 max-w-4xl mx-auto">
          <div className="rounded-3xl p-8 bg-gradient-to-r from-slate-900 via-slate-900/90 to-slate-900 border border-slate-800 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6 text-left">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <ZapIcon className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                Simple Creator Pricing
              </div>
              <h2 className="text-2xl font-bold text-white">Start Free, Upgrade when you Scale</h2>
              <p className="text-sm text-slate-400 max-w-md">
                1 active campaign + 100 DMs/mo completely free. Pro is just $9/month for unlimited campaigns and sends.
              </p>
            </div>

            <Link
              href="/login"
              className="shrink-0 px-8 py-3.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:scale-105 shadow-xl shadow-rose-500/20 transition-all"
            >
              Get Started Now
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-600">
        <p>© 2026 AutoDM. All rights reserved. Built for Instagram creators.</p>
      </footer>
    </div>
  );
}
