'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { InstagramIcon, PlusIcon, ZapIcon, SpinnerIcon, UsersIcon } from '@/components/icons';
import BrandLogo from '@/components/BrandLogo';

interface DashboardNavbarProps {
  userEmail?: string | null;
  isPro?: boolean;
  isIgConnected?: boolean;
}

/** Sign-out button with instant pending feedback (form POST would otherwise go silent). */
function SignOutButton({ variant = 'default' }: { variant?: 'default' | 'danger' }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={
        variant === 'danger'
          ? 'inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait'
          : 'inline-flex items-center gap-1.5 text-xs font-semibold text-surface-500 hover:text-surface-900 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait'
      }
    >
      {pending && <SpinnerIcon className="w-3.5 h-3.5" />}
      <span>{pending ? 'Logging out…' : 'Log out'}</span>
    </button>
  );
}

export default function DashboardNavbar({
  userEmail,
  isPro = false,
  isIgConnected = false,
}: DashboardNavbarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Derive user initial for avatar
  const userInitial = userEmail ? userEmail[0].toUpperCase() : '?';

  return (
    <header className="sticky top-0 z-40 w-full border-b border-surface-200 bg-[#FAF7F2]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

        {/* Left: Logo + Nav */}
        <div className="flex items-center gap-7 min-w-0">
          <BrandLogo size="sm" href="/dashboard" wordmarkClassName="hidden sm:block" />

          <nav className="hidden md:flex items-center gap-1 bg-white p-1 rounded-xl border border-surface-200">
            <Link
              href="/dashboard"
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all duration-200 ${
                pathname === '/dashboard'
                  ? 'bg-white text-surface-900 shadow-sm'
                  : 'text-surface-600 hover:text-surface-900 hover:bg-white/50'
              }`}
            >
              Automations
            </Link>
            <Link
              href="/dashboard/leads"
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all duration-200 ${
                pathname.startsWith('/dashboard/leads')
                  ? 'bg-white text-surface-900 shadow-sm'
                  : 'text-surface-600 hover:text-surface-900 hover:bg-white/50'
              }`}
            >
              <UsersIcon className="w-3.5 h-3.5 text-rose-500" />
              <span>Leads</span>
            </Link>
            <Link
              href="/dashboard/new"
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all duration-200 ${
                pathname === '/dashboard/new'
                  ? 'bg-brand-600 text-white'
                  : 'text-surface-600 hover:text-surface-900 hover:bg-surface-50'
              }`}
            >
              <PlusIcon className="w-3.5 h-3.5" />
              New Automation
            </Link>
          </nav>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3 shrink-0">

          {/* IG connection status */}
          <div
            className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all ${
              isIgConnected
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-700'
                : 'bg-surface-100/80 border-surface-200 text-surface-500'
            }`}
          >
            <span className="relative flex h-2 w-2">
              {isIgConnected && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isIgConnected ? 'bg-emerald-500' : 'bg-surface-400'}`} />
            </span>
            <InstagramIcon className="w-3.5 h-3.5" />
            <span>{isIgConnected ? 'Instagram Connected' : 'Instagram Disconnected'}</span>
          </div>

          {/* Plan badge / upgrade */}
          {isPro ? (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-600 text-white text-xs font-bold tracking-wide">
              <ZapIcon className="w-3 h-3" />
              PRO
            </span>
          ) : (
            <Link
              href="/dashboard?upgrade=pro"
              className="btn-brand px-3.5 py-1.5 text-xs"
            >
              <ZapIcon className="w-3.5 h-3.5" />
              Upgrade Pro
            </Link>
          )}

          {/* User avatar + signout */}
          <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-surface-200">
            {/* Avatar initial */}
            <div
              className="w-8 h-8 rounded-full bg-brand-600 p-[1.5px] shrink-0"
              title={userEmail || ''}
            >
              <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-xs font-bold text-surface-900">
                {userInitial}
              </div>
            </div>

            <form action="/auth/signout" method="POST">
              <SignOutButton />
            </form>
          </div>

          {/* Mobile hamburger */}
          <button
            type="button"
            id="mobile-menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden flex flex-col justify-center items-center w-11 h-11 gap-1.5 rounded-xl border border-surface-200/80 bg-white hover:bg-surface-50 transition-colors cursor-pointer shrink-0"
            aria-label="Toggle menu"
          >
            <span className={`block w-4 h-0.5 bg-surface-700 rounded-full transition-all duration-200 ${mobileOpen ? 'translate-y-2 rotate-45' : ''}`} />
            <span className={`block w-4 h-0.5 bg-surface-700 rounded-full transition-all duration-200 ${mobileOpen ? 'opacity-0 scale-x-0' : ''}`} />
            <span className={`block w-4 h-0.5 bg-surface-700 rounded-full transition-all duration-200 ${mobileOpen ? '-translate-y-2 -rotate-45' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <div className={`md:hidden overflow-hidden transition-all duration-200 ${mobileOpen ? 'max-h-[80vh] overflow-y-auto border-b border-surface-200/80 bg-white/95 backdrop-blur-xl' : 'max-h-0'}`}>
        <nav className="px-4 py-3 space-y-1.5">
          <Link
            href="/dashboard"
            onClick={() => setMobileOpen(false)}
            className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
              pathname === '/dashboard' ? 'bg-brand-50 text-brand-700' : 'text-surface-700 hover:bg-surface-100'
            }`}
          >
            Automations
          </Link>
          <Link
            href="/dashboard/leads"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
              pathname.startsWith('/dashboard/leads') ? 'bg-brand-50 text-brand-700' : 'text-surface-700 hover:bg-surface-100'
            }`}
          >
            <UsersIcon className="w-4 h-4 text-rose-500" />
            <span>Leads</span>
          </Link>
          <Link
            href="/dashboard/new"
            onClick={() => setMobileOpen(false)}
            className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
              pathname === '/dashboard/new' ? 'bg-brand-600 text-white' : 'text-surface-700 hover:bg-surface-100'
            }`}
          >
            New Automation
          </Link>

          <div className="pt-3 mt-2 border-t border-surface-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-brand-100 flex items-center justify-center text-xs font-bold text-brand-700">
                {userInitial}
              </div>
              <span className="text-xs text-surface-500 max-w-[160px] truncate">{userEmail}</span>
            </div>
            <form action="/auth/signout" method="POST">
              <SignOutButton variant="danger" />
            </form>
          </div>
        </nav>
      </div>
    </header>
  );
}
