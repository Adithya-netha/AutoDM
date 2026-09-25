'use client';

import { useState } from 'react';
import Image from 'next/image';
import { startInstagramConnect, disconnectInstagramAccount } from '@/actions/instagram';
import {
  InstagramIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  Trash2Icon,
  ExternalLinkIcon,
} from '@/components/icons';
import { sanitizeUserFacingError } from '@/lib/error-utils';

export type ConnectionStatus = 'connected' | 'needs_reconnect' | 'expired' | 'disconnected';

export interface InstagramProfileData {
  username?: string;
  name?: string;
  profilePictureUrl?: string;
}

export default function InstagramConnection({
  initialStatus,
  expiresAt,
  profile,
}: {
  initialStatus: ConnectionStatus;
  expiresAt: string | null;
  profile?: InstagramProfileData | null;
}) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [showConfirmDisconnect, setShowConfirmDisconnect] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const expiresTimestamp = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const isExpiringSoon =
    Number.isFinite(expiresTimestamp) &&
    expiresTimestamp - Date.now() < 7 * 24 * 60 * 60 * 1000;

  const handleConnect = async () => {
    setIsConnecting(true);
    setActionError(null);
    try {
      await startInstagramConnect();
    } catch (err) {
      setIsConnecting(false);
      setActionError(sanitizeUserFacingError(err, 'Failed to start Instagram connect. Please try again.'));
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setActionError(null);
    try {
      const res = await disconnectInstagramAccount();
      if (res?.error) {
        setActionError(sanitizeUserFacingError(res.error, 'Failed to disconnect Instagram account.'));
        setIsDisconnecting(false);
      } else {
        setShowConfirmDisconnect(false);
        setIsDisconnecting(false);
      }
    } catch (err) {
      setActionError(sanitizeUserFacingError(err, 'Failed to disconnect Instagram account. Please try again.'));
      setIsDisconnecting(false);
    }
  };

  const isConnected = initialStatus === 'connected';
  const needsReconnect = initialStatus === 'needs_reconnect' || initialStatus === 'expired';

  const displayInitial = (profile?.name || profile?.username || 'IG')
    .replace(/^[^a-zA-Z0-9]+/, '')
    .charAt(0)
    .toUpperCase() || 'IG';

  return (
    <>
      <div className="glass-card px-5 py-4 sm:py-5 transition-all duration-200">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">

          {/* Left: Avatar / Icon + Profile Info */}
          <div className="flex items-center gap-3.5 min-w-0">
            {isConnected ? (
              /* Connected: Compact Profile Photo with Instagram Gradient Ring */
              <div className="relative shrink-0 w-11 h-11 sm:w-12 sm:h-12 max-w-[48px] max-h-[48px]">
                <div className="w-full h-full rounded-full p-[2px] bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 shadow-xs flex items-center justify-center">
                  <div className="w-full h-full rounded-full overflow-hidden bg-surface-900 flex items-center justify-center border border-white">
                    {profile?.profilePictureUrl && !imgError ? (
                      <Image
                        src={profile.profilePictureUrl}
                        alt={profile.username || 'Instagram Account'}
                        width={48}
                        height={48}
                        unoptimized
                        className="w-full h-full object-cover block rounded-full"
                        onError={() => setImgError(true)}
                      />
                    ) : (
                      <span className="text-white font-black text-xs sm:text-sm tracking-wider">
                        {displayInitial}
                      </span>
                    )}
                  </div>
                </div>
                {/* Mini Instagram logo badge overlay */}
                <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center border border-white shadow-xs">
                  <InstagramIcon className="w-2 h-2" />
                </div>
              </div>
            ) : (
              /* Disconnected / Needs Reconnect Icon */
              <div
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                  needsReconnect
                    ? 'bg-rose-50 text-rose-500 border border-rose-200/70'
                    : 'bg-surface-100 text-surface-400 border border-surface-200/70'
                }`}
              >
                <InstagramIcon className="w-5 h-5" />
              </div>
            )}

            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {isConnected ? (
                  <>
                    {profile?.username ? (
                      <a
                        href={`https://instagram.com/${profile.username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm sm:text-base font-extrabold text-surface-900 hover:text-brand-600 transition-colors flex items-center gap-1 group truncate"
                        title="View profile on Instagram"
                      >
                        <span>@{profile.username}</span>
                        <ExternalLinkIcon className="w-3.5 h-3.5 text-surface-400 group-hover:text-brand-600 transition-colors shrink-0" />
                      </a>
                    ) : (
                      <h2 className="text-sm sm:text-base font-bold text-surface-900">
                        Instagram Account
                      </h2>
                    )}

                    <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs text-[11px] font-bold py-0.5 px-2">
                      <span className="relative flex h-1.5 w-1.5 mr-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                      </span>
                      Connected &amp; Active
                    </span>
                  </>
                ) : needsReconnect ? (
                  <>
                    <h2 className="text-sm sm:text-base font-bold text-surface-900">
                      Instagram Account
                    </h2>
                    <span className="badge bg-rose-50 text-rose-600 border border-rose-200 text-xs font-semibold">
                      <AlertTriangleIcon className="w-3 h-3 mr-1" />
                      Needs Reconnect
                    </span>
                  </>
                ) : (
                  <>
                    <h2 className="text-sm sm:text-base font-bold text-surface-900">
                      Instagram Account
                    </h2>
                    <span className="badge bg-surface-100 text-surface-500 border border-surface-200 text-xs font-medium">
                      Not Connected
                    </span>
                  </>
                )}
              </div>

              {/* Clean, concise subtitle */}
              <p className="text-xs text-surface-500">
                {isConnected
                  ? profile?.name
                    ? `${profile.name} · Professional Account linked via Meta Graph API`
                    : 'Professional Account linked via Meta Graph API'
                  : needsReconnect
                  ? 'Your Instagram session has expired. Reconnect now to resume comment automations.'
                  : 'Connect your Instagram Professional account in 1 click. Note: personal accounts can’t be connected.'}
              </p>

              {isExpiringSoon && isConnected && (
                <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-amber-700">
                  <AlertTriangleIcon className="w-3.5 h-3.5 shrink-0" />
                  Session renewing soon — reconnect to ensure uninterrupted delivery.
                </div>
              )}

              {actionError && (
                <p className="text-xs text-rose-600 pt-1 font-medium">{actionError}</p>
              )}
            </div>
          </div>

          {/* Right: Action buttons */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {isConnected ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowConfirmDisconnect(true)}
                  disabled={isConnecting || isDisconnecting}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 transition-all cursor-pointer disabled:opacity-50"
                  title="Disconnect account and wipe tokens"
                >
                  <Trash2Icon className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>

                <button
                  onClick={handleConnect}
                  disabled={isConnecting || isDisconnecting}
                  className="btn-secondary px-4 py-2.5 text-xs font-semibold shadow-xs"
                >
                  {isConnecting ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>Connecting…</span>
                    </>
                  ) : (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 text-surface-400" />
                      <span>Reconnect</span>
                    </>
                  )}
                </button>
              </>
            ) : needsReconnect ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowConfirmDisconnect(true)}
                  disabled={isConnecting || isDisconnecting}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Trash2Icon className="w-3.5 h-3.5" />
                  <span>Wipe Stale Data</span>
                </button>

                <button
                  onClick={handleConnect}
                  disabled={isConnecting || isDisconnecting}
                  className="btn-brand shadow-brand-md px-4 py-2.5 text-xs font-semibold"
                >
                  {isConnecting ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>Connecting…</span>
                    </>
                  ) : (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5" />
                      <span>Reconnect Now</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <button
                onClick={handleConnect}
                disabled={isConnecting}
                className="btn-brand shadow-brand-md px-5 py-2.5 text-xs sm:text-sm font-semibold"
              >
                {isConnecting ? (
                  <>
                    <RefreshCwIcon className="w-4 h-4 animate-spin" />
                    <span>Connecting…</span>
                  </>
                ) : (
                  <>
                    <InstagramIcon className="w-4 h-4" />
                    <span>Connect Instagram</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Disconnect & Wipe Confirmation Modal ───────────────────── */}
      {showConfirmDisconnect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/50 backdrop-blur-sm animate-backdrop-fade overflow-y-auto">
          <div className="bg-white rounded-2xl border border-surface-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-modal-pop my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
                <Trash2Icon className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-surface-900">Disconnect &amp; Wipe Instagram Data?</h3>
                <p className="text-xs text-surface-500 leading-relaxed">
                  This action complies with Meta’s Data Deletion Policy. It will immediately:
                </p>
              </div>
            </div>

            <ul className="text-xs text-surface-700 space-y-1.5 list-disc pl-5 bg-surface-50 p-3.5 rounded-xl border border-surface-200/70">
              <li>Unregister Meta Graph API webhook listeners.</li>
              <li>Permanently erase stored access tokens from the database.</li>
              <li>Remove your active automations and associated delivery logs.</li>
              <li>Evict all cached credentials and rate limit buffers.</li>
            </ul>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmDisconnect(false)}
                disabled={isDisconnecting}
                className="btn-secondary px-4 py-2 text-xs font-semibold w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={isDisconnecting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto"
              >
                {isDisconnecting ? (
                  <>
                    <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                    <span>Wiping Data…</span>
                  </>
                ) : (
                  <span>Yes, Disconnect &amp; Wipe</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
