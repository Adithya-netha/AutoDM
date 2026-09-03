'use client';

import { useState } from 'react';
import { startInstagramConnect, disconnectInstagramAccount } from '@/actions/instagram';
import {
  InstagramIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  Trash2Icon,
} from '@/components/icons';

export type ConnectionStatus = 'connected' | 'needs_reconnect' | 'expired' | 'disconnected';

export default function InstagramConnection({
  initialStatus,
  expiresAt,
}: {
  initialStatus: ConnectionStatus;
  expiresAt: string | null;
}) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [showConfirmDisconnect, setShowConfirmDisconnect] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
      console.error(err);
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setActionError(null);
    try {
      const res = await disconnectInstagramAccount();
      if (res?.error) {
        setActionError(res.error);
        setIsDisconnecting(false);
      } else {
        setShowConfirmDisconnect(false);
        setIsDisconnecting(false);
      }
    } catch (err) {
      console.error(err);
      setActionError('Failed to disconnect Instagram account. Please try again.');
      setIsDisconnecting(false);
    }
  };

  const isConnected = initialStatus === 'connected';
  const needsReconnect = initialStatus === 'needs_reconnect' || initialStatus === 'expired';

  return (
    <>
      <div className="glass-card p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">

          {/* Left: Icon + info */}
          <div className="flex items-start gap-4">
            {/* Icon */}
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                : needsReconnect
                ? 'bg-rose-50 text-rose-500 border border-rose-200/70'
                : 'bg-surface-100 text-surface-400 border border-surface-200/70'
            }`}>
              <InstagramIcon className="w-6 h-6" />
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-sm font-bold text-surface-900">Instagram Account</h2>

                {isConnected ? (
                  <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    Connected &amp; Active
                  </span>
                ) : needsReconnect ? (
                  <span className="badge bg-rose-50 text-rose-600 border border-rose-200">
                    <AlertTriangleIcon className="w-3 h-3" />
                    Needs Reconnect
                  </span>
                ) : (
                  <span className="badge bg-surface-100 text-surface-500 border border-surface-200">
                    Not Connected
                  </span>
                )}
              </div>

              <p className="text-xs text-surface-500 max-w-xl leading-relaxed">
                {isConnected
                  ? 'Your account is linked via official Meta Graph API OAuth 2.0. Comments matching your campaign keywords trigger instant private DMs.'
                  : 'Connect your Instagram Creator or Business account in 1 click. Zero password sharing, 100% Meta compliant.'}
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

              {/* Meta review checklist: the IG-side toggle is the #1 "connected but silent" cause */}
              <div className="pt-2 text-[11px] text-surface-500 leading-relaxed max-w-xl">
                <span className="font-semibold text-surface-700">DM delivery checklist:</span>{' '}
                Business/Creator account · approved the 3 permissions at connect time ·{' '}
                <span className="font-semibold">Allow access to messages ON</span> in Instagram →
                Messages and story replies → Message requests → Connected tools.
              </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-950/50 backdrop-blur-sm animate-backdrop-fade">
          <div className="bg-white rounded-2xl border border-surface-200 shadow-2xl max-w-md w-full p-6 space-y-5 animate-modal-pop">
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
              <li>Remove your active campaigns and associated automation logs.</li>
              <li>Evict all cached credentials and rate limit buffers.</li>
            </ul>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmDisconnect(false)}
                disabled={isDisconnecting}
                className="btn-secondary px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={isDisconnecting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-all cursor-pointer disabled:opacity-50"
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
