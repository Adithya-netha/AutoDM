'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signInWithMagicLink, signInWithPassword, signUpWithPassword } from '../actions/auth';
import { SparklesIcon, SendIcon, CheckCircle2Icon, AlertTriangleIcon, LockIcon, MailIcon, UserPlusIcon } from '../../components/icons';

type AuthMode = 'password_login' | 'password_signup' | 'magic_link';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('password_login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setStatus('loading');
    setErrorMessage('');
    setSuccessMessage('');

    try {
      if (mode === 'magic_link') {
        const res = await signInWithMagicLink(email);
        if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else {
          setStatus('success');
          setSuccessMessage(`We sent a magic sign-in link to ${email}. Click the link in your email to log in.`);
        }
      } else if (mode === 'password_login') {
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
        if (!password || password.length < 6) {
          setStatus('error');
          setErrorMessage('Password must be at least 6 characters.');
          return;
        }
        const res = await signUpWithPassword(email, password);
        if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else if (res?.success) {
          setStatus('success');
          setSuccessMessage(`Account created! Check ${email} for a confirmation link, or log in now.`);
        } else {
          setStatus('error');
          setErrorMessage('Failed to create account. Please try again.');
        }
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err.message || 'An unexpected error occurred.');
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 relative selection:bg-rose-500/30 selection:text-rose-200 antialiased overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-tr from-fuchsia-600/20 via-rose-500/20 to-amber-500/20 blur-[120px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-4 group">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 flex items-center justify-center text-white shadow-xl shadow-rose-500/20 group-hover:scale-105 transition-transform">
              <SparklesIcon className="w-6 h-6" />
            </div>
            <span className="text-2xl font-black tracking-tight text-white">
              Auto<span className="bg-gradient-to-r from-fuchsia-400 via-rose-400 to-amber-300 bg-clip-text text-transparent">DM</span>
            </span>
          </Link>
          <h1 className="text-2xl font-black text-white">
            {mode === 'password_signup' ? 'Create Your Account' : 'Welcome Back'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {mode === 'password_signup'
              ? 'Sign up to start automating your Instagram comments & DMs.'
              : 'Sign in to access your AutoDM campaign studio.'}
          </p>
        </div>

        {/* Card */}
        <div className="p-8 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-2xl backdrop-blur-xl">
          {/* Navigation Tabs */}
          <div className="flex bg-slate-950/80 p-1 rounded-xl border border-slate-800/80 mb-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setMode('password_login'); setStatus('idle'); }}
              className={`flex-1 py-2 rounded-lg transition-all ${
                mode === 'password_login'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => { setMode('password_signup'); setStatus('idle'); }}
              className={`flex-1 py-2 rounded-lg transition-all ${
                mode === 'password_signup'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => { setMode('magic_link'); setStatus('idle'); }}
              className={`flex-1 py-2 rounded-lg transition-all ${
                mode === 'magic_link'
                  ? 'bg-slate-800 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Magic Link
            </button>
          </div>

          {status === 'success' ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                <CheckCircle2Icon className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-white">Action Required</h2>
                <p className="text-sm text-slate-300">{successMessage}</p>
              </div>
              <button
                onClick={() => setStatus('idle')}
                className="text-xs text-slate-400 hover:text-white underline pt-2"
              >
                Back to Authentication
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider"
                >
                  Email Address
                </label>
                <div className="relative">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all"
                    placeholder="creator@yourbrand.com"
                    disabled={status === 'loading'}
                  />
                </div>
              </div>

              {mode !== 'magic_link' && (
                <div>
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider"
                  >
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent transition-all"
                    placeholder="••••••••"
                    disabled={status === 'loading'}
                  />
                </div>
              )}

              {status === 'error' && (
                <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-950/70 border border-rose-500/30 text-rose-300 text-xs font-medium">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={status === 'loading'}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl shadow-xl font-bold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-rose-500/25 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-rose-500 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] transition-all mt-2"
              >
                {status === 'loading' ? (
                  <span>Processing...</span>
                ) : mode === 'password_login' ? (
                  <>
                    <LockIcon className="w-4 h-4" />
                    <span>Log In</span>
                  </>
                ) : mode === 'password_signup' ? (
                  <>
                    <UserPlusIcon className="w-4 h-4" />
                    <span>Create Account</span>
                  </>
                ) : (
                  <>
                    <SendIcon className="w-4 h-4" />
                    <span>Send Magic Link</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Back Link */}
        <div className="text-center mt-6">
          <Link href="/" className="text-xs text-slate-400 hover:text-slate-200 transition-colors">
            ← Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
