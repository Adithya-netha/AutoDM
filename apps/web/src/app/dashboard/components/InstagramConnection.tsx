'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { startInstagramConnect } from '../../actions/instagram';
import { InstagramIcon, AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon, ShieldCheckIcon } from '../../../components/icons';

type ConnectionStatus = 'connected' | 'needs_reconnect' | 'expired' | 'disconnected';

export default function InstagramConnection({
  initialStatus,
  expiresAt,
}: {
  initialStatus: ConnectionStatus;
  expiresAt: string | null;
}) {
  const searchParams = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    const error = searchParams.get('error');
    if (error) {
      const messages: Record<string, string> = {
        denied: 'Instagram connection was cancelled.',
        not_professional: 'Please connect a Professional Instagram account (Business or Creator).',
        no_page_linked: 'Please link a Facebook Page to your Instagram account in Meta Business Suite.',
        missing_params: 'Invalid response from Meta. Please try again.',
        invalid_state: 'Security verification failed. Please try again.',
        db_save_failed: 'Failed to save connection details.',
        oauth_failed: 'An unexpected error occurred during connection.',
      };
      setErrorMsg(messages[error] || messages.oauth_failed);
    }
  }, [searchParams]);

  // Check if token expires in less than 7 days (safe check for null/invalid date)
  const expiresTimestamp = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const isExpiringSoon =
    Number.isFinite(expiresTimestamp) &&
    expiresTimestamp - Date.now() < 7 * 24 * 60 * 60 * 1000;


  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      await startInstagramConnect();
    } catch (err) {
      console.error(err);
      setIsConnecting(false);
    }
  };

  const isConnected = initialStatus === 'connected';

  return (
    <div className="relative overflow-hidden rounded-2xl bg-slate-900/80 border border-slate-800 p-6 backdrop-blur-xl transition-all">
      {/* Subtle background glow */}
      <div className="absolute -top-16 -right-16 w-36 h-36 bg-gradient-to-br from-fuchsia-600/10 via-rose-500/10 to-amber-500/10 rounded-full blur-2xl pointer-events-none" />

      {errorMsg && (
        <div className="mb-4 flex items-center gap-3 p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-sm">
          <AlertTriangleIcon className="w-5 h-5 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-rose-500/20">
            <InstagramIcon className="w-6 h-6" />
          </div>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-bold text-white">Instagram Account</h2>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-400" />
                  Connected & Ready
                </span>
              ) : initialStatus === 'needs_reconnect' || initialStatus === 'expired' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-950/80 text-rose-300 border border-rose-500/30">
                  <AlertTriangleIcon className="w-3.5 h-3.5 text-rose-400" />
                  Needs Reconnect
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                  Not Connected
                </span>
              )}
            </div>

            <p className="text-sm text-slate-400 mt-1 max-w-xl">
              {isConnected
                ? 'Your Instagram Professional account is connected. Comments on your active campaigns will receive automated DM replies.'
                : 'Connect your Instagram Creator or Business account to enable comment-to-DM automation on your posts and reels.'}
            </p>

            {isExpiringSoon && isConnected && (
              <div className="flex items-center gap-2 mt-2 text-xs font-medium text-amber-400">
                <AlertTriangleIcon className="w-4 h-4 text-amber-400" />
                <span>Instagram token expires in less than 7 days. Reconnect now to ensure zero downtime.</span>
              </div>
            )}
          </div>
        </div>

        <button
          onClick={handleConnect}
          disabled={isConnecting}
          className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:opacity-50 disabled:cursor-not-allowed ${
            isConnected
              ? 'bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white border border-slate-700 hover:border-slate-600 focus:ring-slate-500'
              : 'bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 text-white shadow-lg shadow-rose-500/25 focus:ring-rose-500 hover:scale-[1.02]'
          }`}
        >
          {isConnecting ? (
            <>
              <RefreshCwIcon className="w-4 h-4 animate-spin" />
              <span>Connecting...</span>
            </>
          ) : isConnected ? (
            <>
              <RefreshCwIcon className="w-4 h-4 text-slate-400" />
              <span>Reconnect Account</span>
            </>
          ) : (
            <>
              <InstagramIcon className="w-4 h-4" />
              <span>Connect Instagram</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
