import React from 'react';
import Link from 'next/link';
import { SparklesIcon, InstagramIcon, ZapIcon } from './icons';

interface NavbarProps {
  userEmail?: string | null;
  planName?: string;
  isPro?: boolean;
  isIgConnected?: boolean;
}

export default function Navbar({
  userEmail,
  planName = 'Free',
  isPro = false,
  isIgConnected = false,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20 group-hover:scale-105 transition-transform">
              <SparklesIcon className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-tight text-white">
                Auto<span className="bg-gradient-to-r from-fuchsia-400 via-rose-400 to-amber-300 bg-clip-text text-transparent">DM</span>
              </span>
              <span className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase rounded-full bg-slate-800/90 text-slate-300 border border-slate-700/60">
                Creator Studio
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1 ml-4">
            <Link
              href="/dashboard"
              className="px-3 py-1.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-850 rounded-lg transition-colors"
            >
              Campaigns
            </Link>
            <Link
              href="/dashboard/new"
              className="px-3 py-1.5 text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-850 rounded-lg transition-colors"
            >
              + New Campaign
            </Link>
          </nav>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Plan Badge */}
          <div className="flex items-center">
            {isPro ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-fuchsia-500/20 text-amber-300 border border-amber-500/40 shadow-sm shadow-amber-500/10">
                <ZapIcon className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                PRO
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 border border-slate-700">
                Free Plan
              </span>
            )}
          </div>

          {/* Instagram Status Pill */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs font-medium">
            <InstagramIcon className={`w-3.5 h-3.5 ${isIgConnected ? 'text-pink-400' : 'text-slate-500'}`} />
            <span className={isIgConnected ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
              {isIgConnected ? 'IG Connected' : 'IG Disconnected'}
            </span>
          </div>

          {/* User info & Sign out */}
          <div className="flex items-center gap-3 pl-2 border-l border-slate-800">
            {userEmail && (
              <span className="hidden lg:inline text-xs text-slate-400 max-w-[160px] truncate" title={userEmail}>
                {userEmail}
              </span>
            )}
            <form action="/auth/signout" method="POST">
              <button
                type="submit"
                className="text-xs font-medium text-slate-400 hover:text-rose-400 px-2.5 py-1 rounded-md hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-all"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </div>
    </header>
  );
}
