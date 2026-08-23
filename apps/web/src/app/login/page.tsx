'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signInWithPassword, signUpWithPassword } from '../actions/auth';
import {
  SparklesIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
} from '../../components/icons';

type AuthMode = 'password_login' | 'password_signup';

const QUERY_ERROR_MESSAGES: Record<string, string> = {
  'auth-callback-failed': 'Sign-in link expired or invalid. Please try again.',
  unauthorized: 'Please sign in to access your dashboard.',
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen relative flex items-center justify-center">
          <div className="w-5 h-5 rounded-full border-2 border-white/20 border-t-ig-pink animate-spin" />
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<AuthMode>('password_login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    const queryError = searchParams.get('error');
    if (queryError) {
      setStatus('error');
      setErrorMessage(QUERY_ERROR_MESSAGES[queryError] || 'Something went wrong. Please try again.');
      window.history.replaceState({}, '', '/login');
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setStatus('loading');
    setErrorMessage('');
    setSuccessMessage('');

    try {
      if (mode === 'password_login') {
        if (!password) {
          setStatus('error');
          setErrorMessage('Please enter your password.');
          return;
        }
        const res = await signInWithPassword(email, password);
        if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else if (res?.success) {
          router.push('/dashboard');
          router.refresh();
        } else {
          setStatus('error');
          setErrorMessage('Failed to authenticate. Please try again.');
        }
      } else if (mode === 'password_signup') {
        if (!password || password.length < 8) {
          setStatus('error');
          setErrorMessage('Password must be at least 8 characters long.');
          return;
        }
        const res = await signUpWithPassword(email, password);
        if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else if (res?.success) {
          // The backend responds identically whether or not the email already
          // existed (anti-enumeration), and Supabase may require email
          // confirmation before the first login — word the message to cover both.
          setStatus('success');
          setSuccessMessage(
            'Account ready. If email confirmation is required, check your inbox — then log in with your credentials.'
          );
          setMode('password_login');
        } else {
          setStatus('error');
          setErrorMessage('Failed to create account. Please try again.');
        }
      }
    } catch (err: unknown) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  };

  return (
    <main className="min-h-screen relative flex flex-col items-center justify-center p-4 sm:p-6 antialiased z-0">
      {/* Subtle glow behind login */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full max-w-lg bg-ig-glow rounded-full blur-[100px] -z-10 pointer-events-none opacity-50" />

      <div className="w-full max-w-[420px] space-y-8 animate-fade-in-up">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-5">
          <Link href="/" className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-tr from-ig-yellow via-ig-pink to-ig-purple shadow-lg hover:scale-105 transition-transform">
            <SparklesIcon className="w-6 h-6 text-white" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold text-white">
              {mode === 'password_signup' ? 'Create an account' : 'Welcome back'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {mode === 'password_signup'
                ? 'Enter your details below to create your account'
                : 'Enter your details to sign in to your account'}
            </p>
          </div>
        </div>

        {/* Main Auth Card */}
        <div className="p-8 sm:p-10 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-xl shadow-2xl">
          {/* Tabs */}
          <div className="flex bg-black/40 p-1.5 rounded-xl border border-white/10 mb-8 text-sm font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('password_login');
                setStatus('idle');
              }}
              className={`flex-1 py-2.5 rounded-lg transition-all ${
                mode === 'password_login'
                  ? 'bg-ig-gradient text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('password_signup');
                setStatus('idle');
              }}
              className={`flex-1 py-2.5 rounded-lg transition-all ${
                mode === 'password_signup'
                  ? 'bg-ig-gradient text-white shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Sign Up
            </button>
          </div>

          {status === 'success' && (
            <div className="mb-6 flex items-start gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
              <CheckCircle2Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {status === 'error' && (
            <div className="mb-6 flex items-start gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="email" className="block text-sm font-medium text-slate-300">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 focus:border-ig-pink focus:ring-1 focus:ring-ig-pink text-white placeholder-slate-500 text-sm transition-all"
                placeholder="name@example.com"
                disabled={status === 'loading'}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="password" className="block text-sm font-medium text-slate-300">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'password_signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 focus:border-ig-pink focus:ring-1 focus:ring-ig-pink text-white placeholder-slate-500 text-sm transition-all"
                placeholder="••••••••"
                disabled={status === 'loading'}
              />
            </div>

            <button
              type="submit"
              disabled={status === 'loading'}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm text-white bg-ig-gradient hover:opacity-90 shadow-[0_0_15px_rgba(225,48,108,0.3)] transition-all hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed mt-4"
            >
              {status === 'loading' ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-black border-t-transparent animate-spin" />
                  <span>Please wait...</span>
                </span>
              ) : mode === 'password_login' ? (
                <span>Sign In</span>
              ) : (
                <span>Create Account</span>
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
