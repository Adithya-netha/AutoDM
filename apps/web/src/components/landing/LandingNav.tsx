'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SparklesIcon, ArrowRightIcon } from '../icons';

export default function LandingNav() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-surface-200/80 backdrop-blur-xl bg-white/85 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between relative">
        
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand-sm transition-all duration-200 group-hover:scale-105 group-hover:shadow-glow-brand">
            <SparklesIcon className="w-4 h-4 text-white" />
          </div>
          <span className="text-base font-extrabold text-surface-900 tracking-tight">Drop Autopilot</span>
        </Link>

        {/* Desktop Navigation — Mathematically Dead-Centered */}
        <nav className="hidden md:flex items-center gap-0.5 bg-surface-100/70 p-1 rounded-full border border-surface-200/70 absolute left-1/2 -translate-x-1/2 shadow-xs">
          {[
            { href: '#demo', label: 'Live Demo' },
            { href: '#how-it-works', label: 'How It Works' },
            { href: '#features', label: 'Features' },
            { href: '#safety', label: 'Meta Safety' },
            { href: '#pricing', label: 'Pricing' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3.5 py-1.5 text-xs font-semibold text-surface-600 hover:text-surface-900 hover:bg-white hover:shadow-xs rounded-full transition-all duration-150"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <Link
            href="/login"
            className="text-xs font-bold text-surface-600 hover:text-surface-900 px-3.5 py-1.5 rounded-full hover:bg-surface-100 transition-colors"
          >
            Log in
          </Link>
          <Link
            href="/login"
            className="btn-brand text-xs font-bold px-4 py-1.5 rounded-full shadow-brand-sm hover:shadow-glow-brand flex items-center gap-1.5 transition-all hover:scale-[1.02]"
          >
            <span>Get Started Free</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex sm:hidden items-center gap-2">
          <Link
            href="/login"
            className="btn-brand text-xs px-3 py-1.5 shadow-brand-sm"
          >
            Start Free
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 rounded-xl text-surface-700 hover:bg-surface-100 transition-colors cursor-pointer border border-surface-200/70"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Slide-down Drawer */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-t border-surface-200/80 bg-white/95 backdrop-blur-xl px-4 pt-3 pb-5 space-y-2 shadow-lg animate-slide-down">
          {[
            { href: '#demo', label: 'Live Demo' },
            { href: '#how-it-works', label: 'How It Works' },
            { href: '#features', label: 'Features' },
            { href: '#safety', label: 'Meta Safety' },
            { href: '#pricing', label: 'Pricing' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-surface-700 hover:text-surface-900 hover:bg-surface-100 transition-colors"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2 border-t border-surface-200/80 flex items-center justify-between gap-3">
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="btn-secondary text-xs flex-1 text-center py-2.5"
            >
              Log in
            </Link>
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="btn-brand text-xs flex-1 text-center py-2.5 shadow-brand-md"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
