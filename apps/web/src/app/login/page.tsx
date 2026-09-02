'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  signInWithPassword,
  signUpWithPassword,
  resendVerificationEmail,
  requestPasswordReset,
} from '../actions/auth';
import {
  SparklesIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  ZapIcon,
  ShieldCheckIcon,
  SendIcon,
  RefreshCwIcon,
} from '../../components/icons';

type AuthMode = 'password_login' | 'password_signup' | 'forgot_password';

const QUERY_ERROR_MESSAGES: Record<string, string> = {
  'auth-callback-failed': 'Verification or reset link is invalid or has expired. Please request a new one.',
  unauthorized: 'Please sign in to access your dashboard.',
};

const BRAND_FEATURES = [
  { icon: ZapIcon, label: 'Instant DM delivery', desc: 'Under 2 seconds on every comment.' },
  { icon: ShieldCheckIcon, label: '100% Meta compliant', desc: 'Official Instagram Graph API only.' },
  { icon: SendIcon, label: '1M+ DMs delivered', desc: 'Trusted by 250+ creators worldwide.' },
];

function formatAuthErrorMessage(err: unknown): string {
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

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-50 flex items-center justify-center">
          <div className="w-5 h-5 rounded-full border-2 border-surface-200 border-t-brand-600 animate-spin" />
        </div>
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
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Email verification screen state
  const [awaitingVerificationEmail, setAwaitingVerificationEmail] = useState<string | null>(null);
  const [awaitingResetEmail, setAwaitingResetEmail] = useState<string | null>(null);
  const [unconfirmedEmailPrompt, setUnconfirmedEmailPrompt] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);

  useEffect(() => {
    const queryError = searchParams.get('error');
    if (queryError) {
      setStatus('error');
      setErrorMessage(QUERY_ERROR_MESSAGES[queryError] || 'Something went wrong. Please try again.');
      window.history.replaceState({}, '', '/login');
    }
  }, [searchParams]);

  // Cooldown countdown timer for resend buttons
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setStatus('loading');
    setErrorMessage('');
    setSuccessMessage('');
    setUnconfirmedEmailPrompt(null);
    setResendFeedback(null);

    try {
      if (mode === 'password_login') {
        if (!password) {
          setStatus('error');
          setErrorMessage('Please enter your password.');
          return;
        }
        const res = await signInWithPassword(email, password);
        if (res?.error === 'email_not_confirmed') {
          setStatus('error');
          setUnconfirmedEmailPrompt(res.email || email);
          setErrorMessage('Your email address is not verified yet.');
        } else if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else if (res?.success) {
          router.push('/dashboard');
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
        } else if (res?.success && res?.needsVerification) {
          setStatus('idle');
          setAwaitingVerificationEmail(res.email || email);
          setResendCooldown(60);
        } else if (res?.success) {
          setStatus('success');
          setSuccessMessage('Account created! Please log in.');
          setMode('password_login');
        } else {
          setStatus('error');
          setErrorMessage('Failed to create account. Please try again.');
        }
      } else if (mode === 'forgot_password') {
        const res = await requestPasswordReset(email);
        if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else {
          setStatus('idle');
          setAwaitingResetEmail(res?.email || email);
          setResendCooldown(60);
        }
      }
    } catch (err: unknown) {
      setStatus('error');
      setErrorMessage(formatAuthErrorMessage(err));
    }
  };

  const handleResendVerification = async (targetEmail: string) => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setResendFeedback(null);
    try {
      const res = await resendVerificationEmail(targetEmail);
      if (res?.error) {
        setResendFeedback(res.error);
      } else {
        setResendFeedback('Verification email sent! Please check your inbox.');
        setResendCooldown(60);
      }
    } catch {
      setResendFeedback('Failed to resend email. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  const handleResendReset = async (targetEmail: string) => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setResendFeedback(null);
    try {
      const res = await requestPasswordReset(targetEmail);
      if (res?.error) {
        setResendFeedback(res.error);
      } else {
        setResendFeedback('Password reset link sent! Please check your inbox.');
        setResendCooldown(60);
      }
    } catch {
      setResendFeedback('Failed to resend reset email. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex antialiased bg-surface-50">

      {/* Left — Brand Panel */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[42%] flex-col justify-between bg-brand-gradient p-12 relative overflow-hidden text-white shadow-2xl">
        {/* Background decoration */}
        <div className="absolute top-0 right-0 w-80 h-80 rounded-full bg-white/10 blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-black/15 blur-xl translate-y-1/3 -translate-x-1/4 pointer-events-none" />

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 relative z-10 w-fit hover:opacity-90 transition-opacity">
          <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center backdrop-blur-md shadow-xs">
            <SparklesIcon className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-extrabold text-white tracking-tight">Drop Autopilot</span>
        </Link>

        {/* Value prop */}
        <div className="space-y-8 relative z-10">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold text-white backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Official Meta Graph API
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight tracking-tight">
              Turn every comment into a paying customer.
            </h2>
            <p className="text-white/80 text-sm leading-relaxed">
              Automate Instagram direct messages with official Meta compliance — ultra-fast, safe, and completely hands-free.
            </p>
          </div>

          <div className="space-y-4">
            {BRAND_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.label} className="flex items-start gap-4 p-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15">
                  <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">{feat.label}</div>
                    <div className="text-xs text-white/75 mt-0.5">{feat.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer note */}
        <p className="text-xs text-white/60 relative z-10 font-medium">
          © {new Date().getFullYear()} Drop Autopilot. Official Meta Graph API Partner.
        </p>
      </div>

      {/* Right — Auth Form / Verification State */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 relative">
        <div className="absolute inset-0 bg-brand-radial pointer-events-none opacity-40" />

        {/* Mobile logo */}
        <Link href="/" className="lg:hidden flex items-center gap-2.5 mb-8 relative z-10">
          <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand-md text-white">
            <SparklesIcon className="w-5 h-5" />
          </div>
          <span className="text-xl font-extrabold text-surface-900 tracking-tight">Drop Autopilot</span>
        </Link>

        <div className="w-full max-w-[420px] relative z-10 animate-fade-in">

          {/* ── View 1: Awaiting Email Verification (Post Signup) ── */}
          {awaitingVerificationEmail ? (
            <div className="bg-white rounded-2xl border border-surface-200 p-8 shadow-card text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shadow-sm">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-extrabold text-surface-900 tracking-tight">
                  Verify your email
                </h1>
                <p className="text-xs text-surface-500 leading-relaxed">
                  We sent a confirmation link to:
                </p>
                <div className="font-mono text-sm font-semibold text-surface-900 bg-surface-100/80 px-3 py-1.5 rounded-lg break-all">
                  {awaitingVerificationEmail}
                </div>
                <p className="text-xs text-surface-500 leading-relaxed pt-1">
                  Click the link inside the email to verify your account and automatically open your dashboard.
                </p>
              </div>

              {resendFeedback && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                  {resendFeedback}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleResendVerification(awaitingVerificationEmail)}
                  disabled={resendCooldown > 0 || isResending}
                  className="w-full btn-secondary py-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  {isResending ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending email…</span>
                    </>
                  ) : resendCooldown > 0 ? (
                    <span>Resend email in {resendCooldown}s</span>
                  ) : (
                    <span>Resend verification email</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAwaitingVerificationEmail(null);
                    setMode('password_login');
                  }}
                  className="text-xs font-semibold text-surface-400 hover:text-surface-700 transition-colors block mx-auto cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          ) : awaitingResetEmail ? (
            /* ── View 2: Awaiting Password Reset Link (Post Forgot Password) ── */
            <div className="bg-white rounded-2xl border border-surface-200 p-8 shadow-card text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shadow-sm">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-extrabold text-surface-900 tracking-tight">
                  Check your inbox
                </h1>
                <p className="text-xs text-surface-500 leading-relaxed">
                  We sent a 15-minute password reset link to:
                </p>
                <div className="font-mono text-sm font-semibold text-surface-900 bg-surface-100/80 px-3 py-1.5 rounded-lg break-all">
                  {awaitingResetEmail}
                </div>
                <p className="text-xs text-surface-500 leading-relaxed pt-1">
                  Click the link in the email to set a new password. The link will expire in <strong>15 minutes</strong>.
                </p>
              </div>

              {resendFeedback && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                  {resendFeedback}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleResendReset(awaitingResetEmail)}
                  disabled={resendCooldown > 0 || isResending}
                  className="w-full btn-secondary py-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  {isResending ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending reset link…</span>
                    </>
                  ) : resendCooldown > 0 ? (
                    <span>Resend in {resendCooldown}s</span>
                  ) : (
                    <span>Resend password reset link</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAwaitingResetEmail(null);
                    setMode('password_login');
                  }}
                  className="text-xs font-semibold text-surface-400 hover:text-surface-700 transition-colors block mx-auto cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          ) : mode === 'forgot_password' ? (
            /* ── View 3: Forgot Password Request Form ── */
            <>
              <div className="mb-8 text-center lg:text-left">
                <h1 className="text-2xl font-extrabold text-surface-900">
                  Reset your password
                </h1>
                <p className="text-sm text-surface-500 mt-1.5">
                  Enter your email address and we’ll send you a 15-minute link to reset your password.
                </p>
              </div>

              {status === 'error' && (
                <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm animate-fade-in">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="block text-sm font-semibold text-surface-700">
                    Email address
                  </label>
                  <input
                    id="reset-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-input"
                    placeholder="you@example.com"
                    disabled={status === 'loading'}
                  />
                </div>

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="btn-brand w-full justify-center py-3 mt-2 shadow-brand-md cursor-pointer"
                >
                  {status === 'loading' ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Sending reset link…</span>
                    </>
                  ) : (
                    'Send Password Reset Link'
                  )}
                </button>
              </form>

              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('password_login');
                    setStatus('idle');
                    setErrorMessage('');
                  }}
                  className="text-xs font-semibold text-surface-500 hover:text-surface-800 transition-colors cursor-pointer"
                >
                  ← Back to Log In
                </button>
              </div>
            </>
          ) : (
            /* ── View 4: Standard Login / Signup Form ── */
            <>
              {/* Heading */}
              <div className="mb-8 text-center lg:text-left">
                <h1 className="text-2xl font-extrabold text-surface-900">
                  {mode === 'password_signup' ? 'Create your account' : 'Welcome back'}
                </h1>
                <p className="text-sm text-surface-500 mt-1.5">
                  {mode === 'password_signup'
                    ? 'Start automating Instagram DMs in minutes.'
                    : 'Sign in to your AutoDM dashboard.'}
                </p>
              </div>

              {/* Mode tabs */}
              <div className="flex p-1 rounded-xl bg-surface-100 border border-surface-200 mb-7">
                <button
                  type="button"
                  onClick={() => {
                    setMode('password_login');
                    setStatus('idle');
                    setUnconfirmedEmailPrompt(null);
                  }}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 cursor-pointer ${
                    mode === 'password_login'
                      ? 'bg-white text-surface-900 shadow-card'
                      : 'text-surface-500 hover:text-surface-700'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('password_signup');
                    setStatus('idle');
                    setUnconfirmedEmailPrompt(null);
                  }}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150 cursor-pointer ${
                    mode === 'password_signup'
                      ? 'bg-white text-surface-900 shadow-card'
                      : 'text-surface-500 hover:text-surface-700'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              {/* Status alerts */}
              {status === 'success' && (
                <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-accent-emerald/8 border border-accent-emerald/20 text-accent-emerald text-sm animate-fade-in">
                  <CheckCircle2Icon className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* Unconfirmed email alert with quick resend */}
              {unconfirmedEmailPrompt && (
                <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs space-y-2.5 animate-fade-in">
                  <div className="flex items-start gap-2">
                    <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Email not verified yet</span>
                      <span>Please check your inbox or request a new verification link below.</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleResendVerification(unconfirmedEmailPrompt)}
                    disabled={resendCooldown > 0 || isResending}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isResending ? (
                      <>
                        <RefreshCwIcon className="w-3 h-3 animate-spin" />
                        <span>Sending…</span>
                      </>
                    ) : resendCooldown > 0 ? (
                      <span>Resend in {resendCooldown}s</span>
                    ) : (
                      <span>Resend Verification Email</span>
                    )}
                  </button>
                  {resendFeedback && (
                    <p className="text-[11px] text-amber-900 font-medium">{resendFeedback}</p>
                  )}
                </div>
              )}

              {status === 'error' && !unconfirmedEmailPrompt && (
                <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm animate-fade-in">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="email" className="block text-sm font-semibold text-surface-700">
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-input"
                    placeholder="you@example.com"
                    disabled={status === 'loading'}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className="block text-sm font-semibold text-surface-700">
                      Password
                      {mode === 'password_signup' && (
                        <span className="text-xs font-normal text-surface-400 ml-1.5">(min. 8 characters)</span>
                      )}
                    </label>
                    {mode === 'password_login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot_password');
                          setStatus('idle');
                          setErrorMessage('');
                        }}
                        className="text-xs font-semibold text-brand-600 hover:text-brand-700 transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete={mode === 'password_signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="form-input pr-10"
                      placeholder="••••••••"
                      disabled={status === 'loading'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600 transition-colors cursor-pointer p-1"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  id="auth-submit-btn"
                  disabled={status === 'loading'}
                  className="btn-brand w-full justify-center py-3 mt-2 shadow-brand-md cursor-pointer font-bold"
                >
                  {status === 'loading' ? (
                    <>
                      <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Please wait…</span>
                    </>
                  ) : mode === 'password_login' ? (
                    'Sign In'
                  ) : (
                    'Create Account'
                  )}
                </button>
              </form>

              {/* Trust note */}
              <p className="mt-6 text-center text-xs text-surface-400">
                By continuing, you agree to our{' '}
                <Link href="/privacy" className="text-brand-600 hover:underline">Privacy Policy</Link>
                {' '}and Terms of Service.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
