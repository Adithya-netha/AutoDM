'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { startInstagramConnect } from '../../actions/instagram';
import {
  InstagramIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
} from '../../../components/icons';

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
    <div className="relative overflow-hidden rounded-3xl bg-white/5 border border-white/10 p-6 sm:p-7 shadow-2xl backdrop-blur-xl hover:border-white/20 transition-all">
      {/* Background Radial Glow */}
      <div className="absolute -top-20 -right-20 w-48 h-48 bg-ig-purple rounded-full blur-[80px] opacity-20 pointer-events-none" />

      {errorMsg && (
        <div className="mb-4 flex items-center gap-3 p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/30 text-rose-300 text-xs font-medium">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-ig-gradient flex items-center justify-center text-white shrink-0 shadow-[0_0_15px_rgba(225,48,108,0.4)]">
            <InstagramIcon className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base font-bold text-white">Instagram Account Connection</h2>
              {isConnected ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-400" />
                  Connected & Autopilot Active
                </span>
              ) : initialStatus === 'needs_reconnect' || initialStatus === 'expired' ? (
                <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold bg-rose-950/80 text-rose-300 border border-rose-500/30">
                  <AlertTriangleIcon className="w-3.5 h-3.5 text-rose-400" />
                  Needs Reconnect
                </span>
              ) : (
                <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">
                  Not Connected
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              {isConnected
                ? 'Your Instagram account is linked via the official Meta Graph API. Comments matching your campaign keywords will receive instant DMs.'
                : 'Connect your Instagram Creator or Business account in 1 click. Zero password sharing and 100% Meta compliant.'}
            </p>

            {isExpiringSoon && isConnected && (
              <div className="flex items-center gap-2 pt-1 text-xs font-semibold text-amber-400">
                <AlertTriangleIcon className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Instagram session renews in less than 7 days. Reconnect now to ensure uninterrupted DM delivery.</span>
              </div>
            )}
          </div>
        </div>

        <button
          onClick={handleConnect}
          disabled={isConnecting}
          className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
            isConnected
              ? 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10'
              : 'bg-ig-gradient text-white shadow-[0_0_15px_rgba(225,48,108,0.3)] hover:scale-[1.02] hover:opacity-90'
          }`}
        >
          {isConnecting ? (
            <>
              <RefreshCwIcon className="w-4 h-4 animate-spin" />
              <span>Connecting with Meta...</span>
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
