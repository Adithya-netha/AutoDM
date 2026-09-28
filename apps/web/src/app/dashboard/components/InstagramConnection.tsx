'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  startInstagramConnect,
  disconnectInstagramAccountById,
  setActiveAccountAction,
} from '@/actions/instagram';
import {
  InstagramIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  Trash2Icon,
  ExternalLinkIcon,
  PlusIcon,
  CheckIcon,
} from '@/components/icons';
import { sanitizeUserFacingError } from '@/lib/error-utils';

export type ConnectionStatus = 'connected' | 'needs_reconnect' | 'expired' | 'disconnected';

export interface InstagramProfileData {
  username?: string;
  name?: string;
  profilePictureUrl?: string;
}

export interface InstagramConnectionAccount {
  id: string;
  username: string | null;
  connection_status: string;
  token_expires_at?: string | null;
}

interface InstagramConnectionProps {
  initialStatus: ConnectionStatus;
  expiresAt: string | null;
  profile?: InstagramProfileData | null;
  accounts?: InstagramConnectionAccount[];
  activeAccountId?: string;
  maxIgAccounts?: number | null;
  planName?: string;
}

export default function InstagramConnection({
  initialStatus,
  expiresAt,
  profile,
  accounts = [],
  activeAccountId,
  maxIgAccounts = 1,
  planName = 'Free',
}: InstagramConnectionProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [targetDisconnectAccount, setTargetDisconnectAccount] = useState<InstagramConnectionAccount | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const router = useRouter();

  const connectedAccounts = accounts.filter((a) => a.connection_status === 'connected');
  const currentActive =
    connectedAccounts.find((a) => a.id === activeAccountId) || connectedAccounts[0];

  const expiresTimestamp = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const isExpiringSoon =
    Number.isFinite(expiresTimestamp) &&
    expiresTimestamp - Date.now() < 7 * 24 * 60 * 60 * 1000;

  const isAtLimit = maxIgAccounts !== null && connectedAccounts.length >= maxIgAccounts;
  const quotaText =
    maxIgAccounts === null
      ? `${connectedAccounts.length} Connected (Unlimited)`
      : `${connectedAccounts.length} / ${maxIgAccounts} Accounts Connected`;

  const handleConnect = async () => {
    if (isAtLimit) {
      const target = planName.toLowerCase() === 'pro' ? 'max' : 'pro';
      router.push(`/dashboard?upgrade=${target}&reason=account_limit_reached`);
      return;
    }
    setIsConnecting(true);
    setActionError(null);
    try {
      await startInstagramConnect();
    } catch (err) {
      setIsConnecting(false);
      setActionError(sanitizeUserFacingError(err, 'Failed to start Instagram connect. Please try again.'));
    }
  };

  const handleSwitchAccount = (accountId: string) => {
    startTransition(async () => {
      try {
        const res = await setActiveAccountAction(accountId);
        if (res.success) {
          router.refresh();
        }
      } catch (err) {
        console.error('Failed to switch active account:', err);
      }
    });
  };

  const handleConfirmDisconnect = async () => {
    if (!targetDisconnectAccount) return;
    setActionError(null);
    startTransition(async () => {
      try {
        const res = await disconnectInstagramAccountById(targetDisconnectAccount.id);
        if (res?.error) {
          setActionError(sanitizeUserFacingError(res.error, 'Failed to disconnect Instagram account.'));
        } else {
          setTargetDisconnectAccount(null);
          router.refresh();
        }
      } catch (err) {
        setActionError(sanitizeUserFacingError(err, 'Failed to disconnect Instagram account. Please try again.'));
      }
    });
  };

  const isConnected = initialStatus === 'connected' || connectedAccounts.length > 0;
  const needsReconnect = initialStatus === 'needs_reconnect' || initialStatus === 'expired';

  return (
    <>
      <div className="glass-card px-5 py-5 transition-all duration-200 space-y-4">
        {/* Card Header & Quota */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-surface-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shadow-xs">
              <InstagramIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-surface-900">Connected Instagram Profiles</h3>
              <p className="text-[11px] text-surface-500">
                Automate comments, direct messages, and leads on your professional accounts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="badge bg-surface-100 text-surface-700 border border-surface-200 text-xs font-semibold px-2.5 py-1">
              {quotaText}
            </span>

            {isConnected && (
              <button
                type="button"
                onClick={handleConnect}
                disabled={isConnecting || isPending}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isAtLimit
                    ? 'bg-surface-100 text-surface-600 hover:bg-surface-200 border border-surface-200'
                    : 'btn-brand shadow-xs'
                }`}
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>{isAtLimit ? 'Upgrade for More' : 'Add Account'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Error notice if any */}
        {actionError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Needs reconnect notice */}
        {needsReconnect && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Your Instagram session has expired. Re-authenticate to ensure uninterrupted automations.</span>
            </div>
            <button
              type="button"
              onClick={handleConnect}
              disabled={isConnecting}
              className="text-xs font-bold text-amber-700 hover:text-amber-900 underline shrink-0 cursor-pointer"
            >
              Reconnect
            </button>
          </div>
        )}

        {/* Expiring soon notice */}
        {isExpiringSoon && !needsReconnect && (
          <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-blue-600" />
            <span>Your Instagram connection token expires in less than 7 days. Reconnect anytime to refresh it.</span>
          </div>
        )}

        {/* Not connected state */}
        {!isConnected ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-xs text-surface-500 max-w-md mx-auto">
              No Instagram accounts connected yet. Link your Professional or Creator account to start automating DMs and capturing leads.
            </p>
            <button
              onClick={handleConnect}
              disabled={isConnecting}
              className="btn-brand shadow-brand-md px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2"
            >
              {isConnecting ? (
                <>
                  <RefreshCwIcon className="w-4 h-4 animate-spin" />
                  <span>Connecting…</span>
                </>
              ) : (
                <>
                  <InstagramIcon className="w-4 h-4" />
                  <span>Connect Instagram Account</span>
                </>
              )}
            </button>
          </div>
        ) : (
          /* Accounts List */
          <div className="space-y-3 pt-1">
            {connectedAccounts.map((acc) => {
              const isActive = acc.id === currentActive?.id;
              const handle = acc.username || (isActive ? profile?.username : null) || (acc.id ? `creator_${acc.id.slice(0, 5)}` : 'creator');

              return (
                <div
                  key={acc.id}
                  className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all ${
                    isActive
                      ? 'bg-emerald-50/40 border-emerald-200 shadow-xs'
                      : 'bg-white border-surface-200/80 hover:border-surface-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Avatar ring */}
                    <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 shadow-xs flex items-center justify-center shrink-0">
                      <div className="w-full h-full rounded-full overflow-hidden bg-surface-900 flex items-center justify-center border border-white">
                        {isActive && profile?.profilePictureUrl && !imgError ? (
                          <Image
                            src={profile.profilePictureUrl}
                            alt={handle}
                            width={40}
                            height={40}
                            unoptimized
                            className="w-full h-full object-cover block rounded-full"
                            onError={() => setImgError(true)}
                          />
                        ) : (
                          <span className="text-white text-xs font-bold">
                            {handle.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-surface-900 text-xs">
                          @{handle}
                        </span>
                        {isActive && (
                          <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold px-2 py-0.2">
                            Active Workspace
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-surface-400">
                        <a
                          href={`https://instagram.com/${handle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-brand-600 inline-flex items-center gap-0.5"
                        >
                          <span>View on Instagram</span>
                          <ExternalLinkIcon className="w-2.5 h-2.5 opacity-60" />
                        </a>
                        <span>•</span>
                        <span className="text-emerald-600 font-semibold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                          Connected
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions for this account */}
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => handleSwitchAccount(acc.id)}
                        disabled={isPending}
                        className="btn-secondary py-1.5 px-3 text-xs font-semibold"
                      >
                        Switch to Account
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setTargetDisconnectAccount(acc)}
                      disabled={isPending}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50/60 hover:bg-rose-100/80 border border-rose-200/60 transition-all cursor-pointer disabled:opacity-50"
                      title="Disconnect this account"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Isolated Disconnect Confirmation Modal ───────────────────── */}
      {targetDisconnectAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/50 backdrop-blur-sm animate-backdrop-fade overflow-y-auto">
          <div className="bg-white rounded-2xl border border-surface-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-modal-pop my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
                <Trash2Icon className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-surface-900">
                  Disconnect @{targetDisconnectAccount.username || 'this account'}?
                </h3>
                <p className="text-xs text-surface-500 leading-relaxed">
                  Disconnecting this profile will pause its active automations.
                </p>
              </div>
            </div>

            <div className="bg-surface-50 p-4 rounded-xl border border-surface-200/80 text-xs text-surface-700 space-y-2">
              <div className="flex items-start gap-2">
                <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>All other connected accounts</strong> and their running campaigns remain completely safe and untouched.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>All captured leads</strong> from this account are permanently preserved in your Leads Hub.
                </span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setTargetDisconnectAccount(null)}
                disabled={isPending}
                className="btn-secondary px-4 py-2 text-xs font-semibold w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnect}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto"
              >
                {isPending ? (
                  <>
                    <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>Disconnecting…</span>
                  </>
                ) : (
                  <span>Yes, Disconnect Profile</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
