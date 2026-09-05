'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { updateUserPassword } from '@/actions/auth';
import {
  CheckCircle2Icon,
  AlertTriangleIcon,
} from '@/components/icons';
import BrandLogo from '@/components/BrandLogo';

function formatResetErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message || '';
    if (
      msg.includes('Failed to find Server Action') ||
      msg.includes('older or newer deployment') ||
      msg.includes('failed-to-find-server-action')
    ) {
      setTimeout(() => {
        window.location.reload();
      }, 1200);
      return 'A new update was deployed. Refreshing the page…';
    }
    if (msg.includes('https://nextjs.org') || msg.includes('digest:')) {
      return 'An unexpected network error occurred. Please try again.';
    }
    return msg;
  }
  return 'An unexpected error occurred. Please try again.';
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!password || password.length < 8) {
      setStatus('error');
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setStatus('error');
      setErrorMessage('Passwords do not match. Please try again.');
      return;
    }

    setStatus('loading');

    try {
      const res = await updateUserPassword(password);
      if (res?.error) {
        setStatus('error');
        setErrorMessage(res.error);
      } else if (res?.success) {
        setStatus('success');
        setSuccessMessage('Password updated successfully! Redirecting to your dashboard…');
        setTimeout(() => {
          router.push('/dashboard');
        }, 1500);
      }
    } catch (err: unknown) {
      setStatus('error');
      setErrorMessage(formatResetErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen flex antialiased bg-surface-50 items-center justify-center p-6 sm:p-10 relative">
      <div className="absolute inset-0 bg-brand-radial pointer-events-none opacity-50" />

      <div className="w-full max-w-[420px] glass-card p-8 sm:p-9 shadow-brand-sm space-y-7 relative z-10 animate-fade-in">
        {/* Header / Logo */}
        <div className="text-center space-y-3">
          <BrandLogo size="lg" className="mb-2 hover:opacity-90 transition-opacity" />
          <h1 className="text-2xl font-extrabold text-surface-900 tracking-tight">
            Choose a new password
          </h1>
          <p className="text-xs text-surface-500 leading-relaxed">
            Enter a secure password with at least 8 characters.
          </p>
        </div>

        {/* Alerts */}
        {status === 'success' && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold animate-fade-in">
            <CheckCircle2Icon className="w-4 h-4 shrink-0 mt-0.5 text-accent-emerald" />
            <span>{successMessage}</span>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
            {errorMessage.toLowerCase().includes('expired') && (
              <Link
                href="/login?mode=forgot_password"
                className="btn-secondary w-full justify-center py-2.5 text-xs font-bold block text-center"
              >
                Request New Reset Link
              </Link>
            )}
          </div>
        )}

        {/* Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-xs font-bold text-surface-700">
              New Password <span className="font-normal text-surface-400">(min. 8 characters)</span>
            </label>
            <input
              id="new-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-input text-xs"
              placeholder="••••••••"
              disabled={status === 'loading' || status === 'success'}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="block text-xs font-bold text-surface-700">
              Confirm New Password
            </label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="form-input text-xs"
              placeholder="••••••••"
              disabled={status === 'loading' || status === 'success'}
            />
          </div>

          <button
            type="submit"
            disabled={status === 'loading' || status === 'success'}
            className="btn-brand w-full justify-center py-3 mt-2 shadow-brand-md cursor-pointer text-xs sm:text-sm font-bold"
          >
            {status === 'loading' ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                <span>Updating password…</span>
              </>
            ) : (
              'Update Password'
            )}
          </button>
        </form>

        {/* Back link */}
        <div className="pt-2 text-center">
          <Link
            href="/login"
            className="text-xs font-semibold text-surface-400 hover:text-surface-700 transition-colors"
          >
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
