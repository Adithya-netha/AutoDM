'use client';

import { useState, useRef, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { InstagramIcon, CheckIcon, SpinnerIcon, PlusIcon, ChevronDownIcon } from '@/components/icons';
import { setActiveAccountAction, startInstagramConnect } from '@/actions/instagram';

export interface AccountItem {
  id: string;
  username: string | null;
  connection_status: string;
}

interface AccountSwitcherProps {
  accounts: AccountItem[];
  activeAccountId?: string;
  maxIgAccounts?: number | null;
  planName?: string;
}

export default function AccountSwitcher({
  accounts,
  activeAccountId,
  maxIgAccounts = 1,
  planName = 'Free',
}: AccountSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const connectedAccounts = accounts.filter((a) => a.connection_status === 'connected');
  const activeAccount =
    connectedAccounts.find((a) => a.id === activeAccountId) || connectedAccounts[0];

  // Close dropdown on click outside or Escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSwitch = (accountId: string) => {
    if (accountId === activeAccount?.id) {
      setIsOpen(false);
      return;
    }
    setSwitchingId(accountId);
    startTransition(async () => {
      try {
        const res = await setActiveAccountAction(accountId);
        if (res.success) {
          router.refresh();
          setIsOpen(false);
        }
      } catch (err) {
        console.error('Failed to switch Instagram account:', err);
      } finally {
        setSwitchingId(null);
      }
    });
  };

  const handleConnectClick = () => {
    setIsOpen(false);
    if (isAtLimit) {
      const target = planName.toLowerCase() === 'pro' ? 'max' : 'pro';
      router.push(`/dashboard?upgrade=${target}&reason=account_limit_reached`);
      return;
    }
    startTransition(async () => {
      await startInstagramConnect();
    });
  };

  // If no connected accounts, render the primary Connect button
  if (connectedAccounts.length === 0) {
    return (
      <button
        type="button"
        onClick={handleConnectClick}
        disabled={isPending}
        className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-surface-200 bg-surface-100 hover:bg-surface-200 text-surface-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
      >
        {isPending ? (
          <SpinnerIcon className="w-3.5 h-3.5 text-surface-600" />
        ) : (
          <InstagramIcon className="w-3.5 h-3.5 text-surface-500" />
        )}
        <span>Connect Instagram</span>
      </button>
    );
  }

  const isAtLimit = maxIgAccounts !== null && connectedAccounts.length >= maxIgAccounts;
  const quotaText =
    maxIgAccounts === null
      ? `${connectedAccounts.length} Connected (Unlimited)`
      : `${connectedAccounts.length} / ${maxIgAccounts} Connected`;

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Switcher Trigger Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
          isOpen
            ? 'bg-emerald-100/90 border-emerald-300 text-emerald-900 shadow-xs'
            : 'bg-emerald-50/80 border-emerald-200 hover:border-emerald-300 text-emerald-800'
        }`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        {/* Animated Green Pulse Indicator */}
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
        </span>

        <InstagramIcon className="w-3.5 h-3.5 text-emerald-700 shrink-0" />

        <span className="font-bold max-w-[130px] sm:max-w-[170px] truncate text-surface-900">
          @{activeAccount?.username || (activeAccount?.id ? `creator_${activeAccount.id.slice(0, 5)}` : 'instagram')}
        </span>

        {connectedAccounts.length > 1 && (
          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-200/60 text-emerald-800 font-bold">
            {connectedAccounts.length}
          </span>
        )}

        <ChevronDownIcon
          className={`w-3 h-3 text-emerald-600 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-surface-200 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          {/* Header & Quota */}
          <div className="px-4 py-2.5 border-b border-surface-100">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
                Instagram Accounts
              </span>
              <span className="text-[11px] font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-100">
                {planName}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-surface-500">
              <span>Account quota</span>
              <span className="font-semibold text-surface-700">{quotaText}</span>
            </div>
          </div>

          {/* Accounts List */}
          <div className="py-1 max-h-64 overflow-y-auto divide-y divide-surface-50">
            {connectedAccounts.map((acc) => {
              const isActive = acc.id === activeAccount?.id;
              const isSwitching = switchingId === acc.id;

              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSwitch(acc.id)}
                  disabled={isSwitching || isPending}
                  className={`w-full px-4 py-2.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-brand-50/60 hover:bg-brand-50'
                      : 'hover:bg-surface-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${
                        isActive
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'bg-surface-100 text-surface-600'
                      }`}
                    >
                      {(acc.username?.[0] || 'I').toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-surface-900 truncate">
                        @{acc.username || (acc.id ? `creator_${acc.id.slice(0, 5)}` : 'creator')}
                      </div>
                      <div className="text-[10px] text-surface-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                        <span>Connected</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 pl-2">
                    {isSwitching ? (
                      <SpinnerIcon className="w-4 h-4 text-brand-600" />
                    ) : isActive ? (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-brand-700">
                        <CheckIcon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Active</span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-surface-400 group-hover:text-surface-600">
                        Switch
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Action Footer */}
          <div className="pt-2 mt-1 border-t border-surface-100 px-3 space-y-1">
            <button
              type="button"
              onClick={handleConnectClick}
              disabled={isPending}
              className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isAtLimit
                  ? 'bg-surface-100 text-surface-600 hover:bg-surface-200'
                  : 'btn-brand shadow-xs'
              }`}
            >
              {isPending ? (
                <SpinnerIcon className="w-3.5 h-3.5" />
              ) : (
                <PlusIcon className="w-3.5 h-3.5" />
              )}
              <span>
                {isAtLimit ? 'Upgrade to Connect More' : 'Connect Another Account'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
