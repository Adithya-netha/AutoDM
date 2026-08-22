'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  SparklesIcon,
  InstagramIcon,
  ZapIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ShieldAlertIcon,
  ChevronDownIcon,
  TrendingUpIcon,
  StarIcon,
  UsersIcon,
  SendIcon,
} from '../components/icons';
import FlowingWorkflow from '../components/landing/FlowingWorkflow';
import LiveCounter from '../components/landing/LiveCounter';
import CampaignVisualizer from '../components/landing/CampaignVisualizer';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Is AutoDM safe for my Instagram account? Could I get banned?',
    answer:
      'Yes, AutoDM is 100% safe. We use the Official Meta Graph API built specifically for Instagram creators and businesses. Unlike dangerous scraping bots or browser extensions that require your Instagram password, AutoDM connects via official Meta login, never sees your password, and strictly adheres to Instagram rate limits so your account remains 100% healthy.',
  },
  {
    question: 'How fast does the follower receive their DM after commenting?',
    answer:
      'Almost instantly! In most cases, our automated engine processes the comment and delivers the private message in under 2 seconds. This immediate response catches followers right when their interest is at its peak.',
  },
  {
    question: 'Do I need an Instagram Creator or Business account?',
    answer:
      'Yes. Meta requires an Instagram Professional account (Creator or Business) to enable official automation features. Switching from a Personal account to a Creator account is 100% free and takes less than 30 seconds inside your Instagram app settings.',
  },
  {
    question: 'Can I automate multiple keywords on the same reel or post?',
    answer:
      'Yes! You can configure custom keywords for each post or reel. AutoDM performs smart keyword detection, so if a user types "Can you please send me the link?", it automatically detects the keyword "link" and sends the message.',
  },
  {
    question: 'What happens when I reach the Free plan limit?',
    answer:
      'On the Free plan, you can run 1 active campaign and send up to 100 automated DMs each month. If you need more campaigns or unlimited sends, you can upgrade to AutoDM Pro for just $9/month anytime.',
  },
];

function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  return (
    <div className="space-y-3">
      {items.map((faq, i) => {
        const isOpen = openIndex === i;
        return (
          <div
            key={i}
            className={`rounded-xl border overflow-hidden transition-all duration-300 backdrop-blur-md ${
              isOpen
                ? 'border-white/20 bg-white/10 shadow-[0_0_15px_rgba(255,255,255,0.05)]'
                : 'border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : i)}
              className="w-full p-5 flex items-center justify-between gap-4 text-left"
            >
              <span className={`font-medium text-sm transition-colors ${isOpen ? 'text-white' : 'text-slate-300'}`}>
                {faq.question}
              </span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-300 ${
                isOpen ? 'bg-white/10 rotate-180' : 'bg-white/5'
              }`}>
                <ChevronDownIcon className={`w-4 h-4 transition-colors ${isOpen ? 'text-white' : 'text-slate-400'}`} />
              </div>
            </button>

            <div
              ref={el => { refs.current[i] = el; }}
              className={`faq-answer ${isOpen ? 'faq-open' : ''}`}
            >
              <div className="px-5 pb-5 text-sm text-slate-300 leading-relaxed border-t border-white/5 pt-4">
                {faq.answer}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function useInView(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setInView(true); obs.disconnect(); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

export default function Home() {
  const metricsView = useInView();
  const stepsView = useInView();
  const safetyView = useInView();
  const reviewsView = useInView();
  const pricingView = useInView();
  const faqView = useInView();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
            
            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex flex-col justify-center items-center w-8 h-8 gap-1.5 rounded-md hover:bg-white/10 transition-colors z-50 relative"
            >
              <span className={`block w-5 h-0.5 bg-slate-300 rounded-full transition-all ${mobileMenuOpen ? 'translate-y-2 rotate-45' : ''}`} />
              <span className={`block w-5 h-0.5 bg-slate-300 rounded-full transition-all ${mobileMenuOpen ? 'opacity-0 scale-x-0' : ''}`} />
              <span className={`block w-5 h-0.5 bg-slate-300 rounded-full transition-all ${mobileMenuOpen ? '-translate-y-2 -rotate-45' : ''}`} />
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        <div className={`md:hidden absolute top-16 left-0 w-full bg-black/95 backdrop-blur-3xl border-b border-white/10 overflow-hidden transition-all duration-300 ease-in-out ${mobileMenuOpen ? 'max-h-[400px] py-4' : 'max-h-0 py-0'}`}>
          <nav className="flex flex-col items-center gap-6 px-4">
            <a href="#flow" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">How it works</a>
            <a href="#safety" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">Safety</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">Pricing</a>
            <div className="w-full h-px bg-white/10 my-2"></div>
            <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="text-base font-medium text-slate-300 hover:text-white transition-colors w-full text-center">Log in</Link>
          </nav>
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
        <div
          ref={metricsView.ref}
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-left"
        >
          {[
            { value: '1M+', label: 'DMs Delivered', desc: 'Reliably on 24/7 autopilot.', icon: <SendIcon className="w-4 h-4" /> },
            { value: '250+', label: 'Active Creators', desc: 'Brands, influencers & educators.', icon: <UsersIcon className="w-4 h-4" /> },
            { value: '+340%', label: 'Higher Click Rate', desc: 'Inboxes convert 5x better.', icon: <TrendingUpIcon className="w-4 h-4" /> },
            { value: '< 2.0s', label: 'Instant Delivery', desc: 'Hit them while they scroll.', icon: <ZapIcon className="w-4 h-4" /> },
          ].map((stat, i) => (
            <div
              key={stat.label}
              className={`p-6 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md space-y-2 transition-all hover:bg-white/10 hover:border-ig-pink/30 hover:-translate-y-1 hover:shadow-[0_0_20px_rgba(225,48,108,0.15)] group ${
                metricsView.inView ? `animate-fade-in-up delay-${(i+1)*100}` : 'opacity-0'
              }`}
            >
              <div className="text-3xl font-bold text-white flex items-center gap-2">
                <span className="text-transparent bg-clip-text bg-ig-gradient">{stat.value}</span>
                {stat.icon && <span className="text-ig-pink">{stat.icon}</span>}
              </div>
              <div className="text-sm font-medium text-slate-200">{stat.label}</div>
              <p className="text-xs text-slate-400">{stat.desc}</p>
            </div>
          ))}
        </div>

        {/* ── How It Works (3 Steps) ── */}
        <section id="how-it-works" ref={stepsView.ref} className="space-y-12 scroll-mt-24 text-left">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              Simple 3-step setup
            </h2>
            <p className="text-base text-slate-400">
              No complex logic or technical knowledge needed. Launch your automation in seconds.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            <div className="hidden md:block absolute top-10 left-[calc(33.33%+1.5rem)] right-[calc(33.33%+1.5rem)] h-px border-t-2 border-dashed border-ig-pink/30 z-0" />

            {[
              {
                step: '1',
                title: 'Connect Account',
                body: 'Securely connect your Instagram account via official Meta Login. We never see your password.',
                delay: 'delay-100',
              },
              {
                step: '2',
                title: 'Set Keyword',
                body: 'Select a post and choose a keyword (e.g. "LINK"). Write the private message you want to send.',
                delay: 'delay-200',
              },
              {
                step: '3',
                title: 'Go Live',
                body: 'When followers comment your keyword, AutoDM sends your message instantly.',
                delay: 'delay-300',
              },
            ].map((s) => (
              <div
                key={s.step}
                className={`p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md space-y-6 relative z-10 hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 hover:border-ig-pink/40 hover:shadow-[0_0_30px_rgba(225,48,108,0.15)] group ${
                  stepsView.inView ? `animate-fade-in-up ${s.delay}` : 'opacity-0'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-ig-gradient flex items-center justify-center text-lg font-bold text-white shadow-[0_0_15px_rgba(225,48,108,0.4)] group-hover:scale-110 transition-transform duration-300">
                  {s.step}
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-white mb-2">{s.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{s.body}</p>
                </div>
              </div>
            ))}
          </div>

          <CampaignVisualizer />
        </section>

        {/* ── Safety ── */}
        <section id="safety" ref={safetyView.ref} className="space-y-10 scroll-mt-24 text-left">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              100% Meta Compliant
            </h2>
            <p className="text-base text-slate-400">
              Built on the official Instagram Graph API. No scraping, no bans, no headaches.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className={`p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md space-y-6 hover:bg-white/10 transition-all ${
              safetyView.inView ? 'animate-fade-in-up' : 'opacity-0'
            }`}>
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

            <div className={`p-8 rounded-2xl bg-slate-900/40 border border-red-500/10 backdrop-blur-md space-y-6 opacity-60 hover:opacity-80 transition-all ${
              safetyView.inView ? 'animate-fade-in-up delay-100' : 'opacity-0'
            }`}>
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
          </div>
        </section>

        {/* ── Pricing ── */}
        <section id="pricing" ref={pricingView.ref} className="space-y-12 scroll-mt-24 text-left">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <h2 className="text-3xl font-semibold text-white tracking-tight">
              Simple pricing
            </h2>
            <p className="text-base text-slate-400">
              Start for free, upgrade when you need more power.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Free Plan */}
            <div className={`p-8 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md flex flex-col justify-between hover:bg-white/10 transition-all ${
              pricingView.inView ? 'animate-fade-in-up delay-100' : 'opacity-0'
            }`}>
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

            {/* Pro Plan */}
            <div className={`p-8 rounded-2xl bg-white/5 border-2 border-ig-purple/50 shadow-[0_0_30px_rgba(131,58,180,0.15)] backdrop-blur-md flex flex-col justify-between relative hover:shadow-[0_0_40px_rgba(131,58,180,0.25)] transition-all ${
              pricingView.inView ? 'animate-fade-in-up delay-200' : 'opacity-0'
            }`}>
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
          </div>
        </section>

        {/* ── FAQ ── */}
        <section ref={faqView.ref} className="space-y-8 max-w-3xl mx-auto text-left">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-semibold text-white tracking-tight">FAQ</h2>
          </div>
          <div className={faqView.inView ? 'animate-fade-in-up' : 'opacity-0'}>
            <FaqAccordion items={FAQ_ITEMS} />
          </div>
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
