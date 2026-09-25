'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRightIcon, MenuIcon, XIcon } from '@/components/icons';
import BrandLogo from '@/components/BrandLogo';

export default function LandingNav() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    // rAF-throttled: setScrolled runs at most once per frame instead of on
    // every raw scroll event (React bails on same value, but the handler
    // itself still cost a call per pixel scrolled).
    let ticking = false;
    const update = () => {
      ticking = false;
      setScrolled(window.scrollY > 8);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-50 border-b bg-[#FAF7F2]/90 backdrop-blur-md transition-colors duration-200 ${scrolled ? 'border-surface-200 shadow-card' : 'border-surface-200/70'}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <BrandLogo size="sm" />

        <nav className="hidden md:flex items-center gap-1">
          {[
            { href: '#how-it-works', label: 'How it works' },
            { href: '#demo', label: 'Demo' },
            { href: '#features', label: 'Features' },
            { href: '#safety', label: 'Safety' },
            { href: '#pricing', label: 'Pricing' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3.5 py-2 text-[13px] font-semibold text-surface-600 hover:text-surface-900 hover:bg-white rounded-lg border border-transparent hover:border-surface-200 transition-all"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <Link
            href="/login"
            className="text-[13px] font-bold text-surface-600 hover:text-surface-900 px-3.5 py-2 rounded-lg hover:bg-white transition-colors"
          >
            Log in
          </Link>
          <Link href="/login" className="btn-brand text-[13px] px-4 py-2" style={{ minHeight: 40 }}>
            <span>Start free</span>
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex md:hidden items-center gap-1.5 sm:gap-2">
          <Link href="/login" className="btn-brand text-xs px-3 py-1.5 sm:px-3.5 sm:py-2">
            Start free
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 rounded-lg text-surface-700 hover:bg-white border border-surface-200 transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <XIcon className="w-5 h-5" />
            ) : (
              <MenuIcon className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-surface-200 bg-white px-4 pt-3 pb-5 space-y-1 animate-slide-down">
          {[
            { href: '#how-it-works', label: 'How it works' },
            { href: '#demo', label: 'Demo' },
            { href: '#features', label: 'Features' },
            { href: '#safety', label: 'Safety' },
            { href: '#pricing', label: 'Pricing' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-surface-700 hover:bg-surface-50 transition-colors"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-2 border-t border-surface-200 flex gap-3">
            <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="btn-secondary text-xs flex-1 text-center py-2.5">
              Log in
            </Link>
            <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="btn-brand text-xs flex-1 text-center py-2.5">
              Start free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
