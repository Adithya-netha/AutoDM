'use client';

import { useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2Icon, AlertTriangleIcon, XIcon } from './icons';

interface Toast {
  type: 'success' | 'error' | 'info';
  message: string;
}

export default function ToastHandler() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    const success = searchParams.get('success');
    const error = searchParams.get('error');
    const payment = searchParams.get('payment');

    if (payment === 'success') {
      setToast({
        type: 'success',
        message: '🎉 Welcome to Drop Autopilot Pro! Unlimited automations & DMs unlocked.',
      });
    } else if (payment === 'cancelled') {
      setToast({
        type: 'info',
        message: 'Payment was cancelled. You can retry whenever you are ready.',
      });
    } else if (payment === 'failed') {
      setToast({
        type: 'error',
        message: 'Payment could not be completed. Please try again or use another UPI/Card method.',
      });
    } else if (success === 'campaign_created') {
      setToast({
        type: 'success',
        message: '🚀 Automation created successfully and is now active!',
      });
    } else if (success === 'instagram_connected') {
      setToast({
        type: 'success',
        message: '✨ Instagram account connected successfully!',
      });
    } else if (error) {
      // Only render known error codes — never reflect arbitrary query text
      const errorMap: Record<string, string> = {
        denied: 'Instagram connection was cancelled. Click Connect Instagram to try again and approve all 3 permissions.',
        not_professional: 'Please connect a Professional Instagram account (Business or Creator). Personal accounts cannot use the API.',
        no_page_linked: 'Could not find an Instagram Professional account on this login. Use a Business/Creator account (no Facebook Page needed).',
        missing_params: 'Invalid response from Meta. Please try again.',
        invalid_state: 'Security state verification failed (expired session). Please click Connect Instagram again.',
        db_save_failed: 'Failed to save account details. Please reconnect.',
        oauth_failed: 'Instagram connection failed. Check Allow access to messages is ON, then try again.',
        campaign_limit: 'Free tier automation limit reached. Upgrade to Pro for unlimited automations.',
        unauthorized: 'Please sign in to continue.',
      };
      setToast({
        type: 'error',
        message: errorMap[error] || 'An unexpected error occurred. Please try again.',
      });
    }

    // Auto-clear params after 6 seconds if a toast was triggered
    if (success || error || payment) {
      const timer = setTimeout(() => {
        setToast(null);
        // Clean URL without triggering a Next.js server re-render
        window.history.replaceState({}, '', pathname);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [searchParams, pathname]);

  if (!toast) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-6 sm:right-6 z-50 sm:w-full sm:max-w-md animate-fade-in-up">
      <div
        className={`p-4 rounded-xl border shadow-card-hover flex items-start gap-3 text-sm font-medium bg-white ${
          toast.type === 'success'
            ? 'border-accent-emerald/30'
            : toast.type === 'error'
            ? 'border-rose-300'
            : 'border-surface-200'
        }`}
      >
        <div className="mt-0.5 shrink-0">
          {toast.type === 'success' ? (
            <CheckCircle2Icon className="w-5 h-5 text-accent-emerald" />
          ) : toast.type === 'error' ? (
            <AlertTriangleIcon className="w-5 h-5 text-rose-500" />
          ) : (
            <div className="w-5 h-5 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center text-xs font-bold">
              i
            </div>
          )}
        </div>
        <div className={`flex-1 leading-snug ${
          toast.type === 'success' ? 'text-surface-800' :
          toast.type === 'error' ? 'text-rose-700' :
          'text-surface-700'
        }`}>{toast.message}</div>
        <button
          onClick={() => {
            setToast(null);
            window.history.replaceState({}, '', pathname);
          }}
          className="text-surface-400 hover:text-surface-700 transition-colors p-2 -m-1 cursor-pointer shrink-0"
          aria-label="Close notification"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
