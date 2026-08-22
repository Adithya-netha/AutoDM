'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SparklesIcon, InstagramIcon, ZapIcon, PlusIcon } from './icons';

interface NavbarProps {
  userEmail?: string | null;
  isPro?: boolean;
  isIgConnected?: boolean;
}

export default function Navbar({
  userEmail,
  isPro = false,
  isIgConnected = false,
}: NavbarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-black/40 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        {/* Brand Logo & Navigation */}
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-ig-yellow via-ig-pink to-ig-purple flex items-center justify-center text-white transition-transform group-hover:scale-105 shadow-md">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-white">
              AutoDM
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/dashboard"
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                pathname === '/dashboard'
                  ? 'bg-white/10 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Campaigns
            </Link>
            <Link
              href="/dashboard/new"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                pathname === '/dashboard/new'
                  ? 'bg-ig-gradient text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>New</span>
            </Link>
          </nav>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-4">
          <div className="flex items-center">
            {isPro ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-ig-pink/20 text-ig-pink border border-ig-pink/30 shadow-sm">
                PRO
              </span>
            ) : (
              <Link
                href="/dashboard?upgrade=pro"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-all shadow-sm"
              >
                Upgrade
              </Link>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs font-medium shadow-sm">
            <InstagramIcon className={`w-3.5 h-3.5 ${isIgConnected ? 'text-ig-pink' : 'text-slate-500'}`} />
            <span className={isIgConnected ? 'text-slate-200' : 'text-slate-500'}>
              {isIgConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-3 pl-4 border-l border-white/10">
            {userEmail && (
              <span className="text-xs font-medium text-slate-500 max-w-[140px] truncate" title={userEmail}>
                {userEmail}
              </span>
            )}
            <form action="/auth/signout" method="POST">
              <button
                type="submit"
                className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
              >
                Log out
              </button>
            </form>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden flex flex-col justify-center items-center w-8 h-8 gap-1.5 rounded-md hover:bg-white/10 transition-colors"
          >
            <span className={`block w-4 h-0.5 bg-slate-300 rounded-full transition-all ${mobileOpen ? 'translate-y-2 rotate-45' : ''}`} />
            <span className={`block w-4 h-0.5 bg-slate-300 rounded-full transition-all ${mobileOpen ? 'opacity-0 scale-x-0' : ''}`} />
            <span className={`block w-4 h-0.5 bg-slate-300 rounded-full transition-all ${mobileOpen ? '-translate-y-2 -rotate-45' : ''}`} />
          </button>
        </div>
      </div>

      <div className={`md:hidden overflow-hidden transition-all ${mobileOpen ? 'max-h-64' : 'max-h-0'}`}>
        <nav className="px-4 py-4 space-y-1 border-t border-white/10 bg-black/60 backdrop-blur-xl">
          <Link href="/dashboard" onClick={() => setMobileOpen(false)} className={`block px-3 py-2 rounded-md text-sm font-medium ${pathname === '/dashboard' ? 'bg-white/10 text-white' : 'text-slate-400'}`}>Campaigns</Link>
          <Link href="/dashboard/new" onClick={() => setMobileOpen(false)} className={`block px-3 py-2 rounded-md text-sm font-medium ${pathname === '/dashboard/new' ? 'bg-ig-gradient text-white shadow-md' : 'text-slate-400'}`}>New Campaign</Link>
          <div className="pt-4 mt-2 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-slate-500">{isIgConnected ? 'IG Connected' : 'IG Disconnected'}</span>
            <form action="/auth/signout" method="POST">
              <button type="submit" className="text-xs font-medium text-slate-400">Log out</button>
            </form>
          </div>
        </nav>
      </div>
    </header>
  );
}
