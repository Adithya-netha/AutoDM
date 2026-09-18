'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  signInWithPassword,
  signInWithGoogle,
  signUpWithPassword,
  resendVerificationEmail,
  verifySignupOtp,
  requestPasswordReset,
} from '@/actions/auth';
import {
  CheckCircle2Icon,
  AlertTriangleIcon,
  ZapIcon,
  ShieldCheckIcon,
  SendIcon,
  RefreshCwIcon,
  KeyIcon,
  EyeIcon,
  EyeOffIcon,
  GoogleIcon,
} from '@/components/icons';
import BrandLogo from '@/components/BrandLogo';
import { AuthSkeleton } from '@/components/Skeletons';

type AuthMode = 'password_login' | 'password_signup' | 'forgot_password';

const QUERY_ERROR_MESSAGES: Record<string, string> = {
  'auth-callback-failed': 'Password reset link is invalid or has expired. Please request a new one.',
  'otp-required': 'Please enter the 6-digit verification code sent to your email to activate your account.',
  'oauth-failed': 'Could not sign in with Google. Please try again.',
  unauthorized: 'Please sign in to access your dashboard.',
  'session-expired': 'Your session has expired. Please sign in again to continue.',
};

const BRAND_FEATURES = [
  { icon: ZapIcon, label: 'Instant DM delivery', desc: 'Under 2 seconds on every comment.' },
  { icon: ShieldCheckIcon, label: '100% Meta compliant', desc: 'Official Instagram Graph API only.' },
  { icon: SendIcon, label: 'High-volume reliability', desc: 'Lossless delivery guarantees with Redis queues.' },
];

function isStaleDeploymentError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message || '';
  return (
    msg.includes('Failed to find Server Action') ||
    msg.includes('older or newer deployment') ||
    msg.includes('failed-to-find-server-action')
  );
}

function formatAuthErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message || '';
    if (isStaleDeploymentError(err)) {
      return 'A new update was deployed. Refreshing the page…';
    }
    if (msg.includes('https://nextjs.org') || msg.includes('digest:')) {
      return 'An unexpected network error occurred. Please try again.';
    }
    return msg;
  }
  return 'An unexpected error occurred. Please try again.';
}

/** Call-site side effect: reload once when the error means a new deploy shipped. */
function reloadOnStaleDeployment(err: unknown) {
  if (isStaleDeploymentError(err)) {
    setTimeout(() => {
      window.location.reload();
    }, 1200);
  }
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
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
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Email verification screen state
  const [awaitingVerificationEmail, setAwaitingVerificationEmail] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [awaitingResetEmail, setAwaitingResetEmail] = useState<string | null>(null);
  const [unconfirmedEmailPrompt, setUnconfirmedEmailPrompt] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);

  useEffect(() => {
    const queryMode = searchParams.get('mode');
    if (queryMode === 'forgot_password' || queryMode === 'password_signup' || queryMode === 'password_login') {
      setMode(queryMode);
    }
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
          setStatus('idle');
          setAwaitingVerificationEmail(res.email || email);
          setResendCooldown(60);
          setResendFeedback('Your email is not verified yet. Please enter the 6-digit code sent to your inbox.');
          return;
        } else if (res?.error) {
          setStatus('error');
          setErrorMessage(res.error);
        } else if (res?.success) {
          router.refresh();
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
      reloadOnStaleDeployment(err);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!awaitingVerificationEmail) return;
    const cleanCode = otpCode.trim().replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setOtpError('Please enter the complete 6-digit verification code.');
      return;
    }
    setIsVerifyingOtp(true);
    setOtpError(null);
    try {
      const res = await verifySignupOtp(awaitingVerificationEmail, cleanCode);
      if (res?.error) {
        setOtpError(res.error);
      } else if (res?.success) {
        router.refresh();
        router.push('/dashboard');
      }
    } catch (err: unknown) {
      setOtpError(formatAuthErrorMessage(err));
      reloadOnStaleDeployment(err);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (status === 'loading' || isGoogleLoading) return;
    setIsGoogleLoading(true);
    setStatus('idle');
    setErrorMessage('');
    try {
      const res = await signInWithGoogle();
      if (res?.error) {
        setStatus('error');
        setErrorMessage(res.error);
        setIsGoogleLoading(false);
      } else if (res?.url) {
        window.location.href = res.url;
      } else {
        setStatus('error');
        setErrorMessage('Failed to initialize Google login. Please try again.');
        setIsGoogleLoading(false);
      }
    } catch (err: unknown) {
      setStatus('error');
      setErrorMessage(formatAuthErrorMessage(err));
      reloadOnStaleDeployment(err);
      setIsGoogleLoading(false);
    }
  };

  const handleResendVerification = async (targetEmail: string) => {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setResendFeedback(null);
    setOtpError(null);
    try {
      const res = await resendVerificationEmail(targetEmail);
      if (res?.error) {
        setResendFeedback(res.error);
      } else {
        setResendFeedback('A new 6-digit verification code has been sent to your inbox.');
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
        <BrandLogo size="lg" theme="white" badgeVariant="glass" className="relative z-10 w-fit hover:opacity-90 transition-opacity" />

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
        <p className="text-xs text-white/80 relative z-10 font-medium">
          © {new Date().getFullYear()} Drop Autopilot. Official Meta Graph API Partner.
        </p>
      </div>

      {/* Right — Auth Form / Verification State */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 relative">
        <div className="absolute inset-0 bg-brand-radial pointer-events-none opacity-40" />

        {/* Mobile logo */}
        <div className="lg:hidden mb-8 relative z-10">
          <BrandLogo size="lg" />
        </div>

        <div className="w-full max-w-[420px] relative z-10 animate-fade-in">

          {/* ── View 1: 6-Digit OTP Verification (Post Signup) ── */}
          {awaitingVerificationEmail ? (
            <div className="bg-white rounded-2xl border border-surface-200 p-6 sm:p-8 shadow-card text-center space-y-6 animate-fade-in">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600 shadow-sm">
                <ShieldCheckIcon className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-extrabold text-surface-900 tracking-tight">
                  Enter verification code
                </h1>
                <p className="text-xs text-surface-500 leading-relaxed">
                  We sent a 6-digit verification code to:
                </p>
                <div className="font-mono text-sm font-semibold text-surface-900 bg-surface-100/80 px-3 py-1.5 rounded-lg break-all">
                  {awaitingVerificationEmail}
                </div>
              </div>

              {otpError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium text-left flex items-start gap-2">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{otpError}</span>
                </div>
              )}

              {resendFeedback && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                  {resendFeedback}
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4 pt-1">
                <div className="space-y-1.5 text-left">
                  <label htmlFor="otp-input" className="block text-xs font-semibold text-surface-600 uppercase tracking-wider text-center">
                    6-Digit Verification Code
                  </label>
                  <input
                    id="otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtpCode(val);
                      if (val.length === 6) {
                        setOtpError(null);
                      }
                    }}
                    placeholder="• • • • • •"
                    className="w-full text-center font-mono text-xl sm:text-2xl font-bold tracking-[0.3em] sm:tracking-[0.5em] indent-[0.3em] sm:indent-[0.5em] py-3 rounded-xl border border-surface-200 bg-surface-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-surface-900 placeholder:text-surface-300"
                    disabled={isVerifyingOtp}
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  disabled={isVerifyingOtp || otpCode.replace(/\D/g, '').length !== 6}
                  className="btn-brand w-full justify-center py-3 text-sm font-bold shadow-brand-md cursor-pointer disabled:opacity-50 transition-all"
                >
                  {isVerifyingOtp ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Verifying code…</span>
                    </>
                  ) : (
                    'Verify & Open Dashboard →'
                  )}
                </button>
              </form>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleResendVerification(awaitingVerificationEmail)}
                  disabled={resendCooldown > 0 || isResending}
                  className="w-full btn-secondary py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isResending ? (
                    <>
                      <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending new code…</span>
                    </>
                  ) : resendCooldown > 0 ? (
                    <span>Resend code in {resendCooldown}s</span>
                  ) : (
                    <span>Resend 6-digit code</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAwaitingVerificationEmail(null);
                    setOtpCode('');
                    setOtpError(null);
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
            <div className="bg-white rounded-2xl border border-surface-200 p-6 sm:p-8 shadow-card text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shadow-sm">
                <KeyIcon className="w-8 h-8" />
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
                    ? 'Drop Autopilot into your workflow in under 2 minutes.'
                    : 'Sign in to your Drop Autopilot dashboard.'}
                </p>
              </div>

              {/* Google OAuth Button */}
              <button
                type="button"
                id="google-signin-btn"
                onClick={handleGoogleSignIn}
                disabled={status === 'loading' || isGoogleLoading}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-surface-200 bg-white hover:bg-surface-50 text-surface-700 font-semibold text-sm shadow-card hover:shadow-brand-sm transition-all duration-150 cursor-pointer disabled:opacity-50"
              >
                {isGoogleLoading ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-surface-300 border-t-surface-700 animate-spin" />
                    <span>Connecting to Google…</span>
                  </>
                ) : (
                  <>
                    <GoogleIcon className="w-5 h-5 shrink-0" />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="relative my-6 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-surface-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-surface-50 px-3 text-surface-400 font-medium">
                    or continue with email
                  </span>
                </div>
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
                      <span>Please check your inbox for your 6-digit verification code or request a new one below.</span>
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
                      <span>Resend Verification Code</span>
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
                        <EyeOffIcon className="w-4 h-4" />
                      ) : (
                        <EyeIcon className="w-4 h-4" />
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
              <p className="mt-6 text-center text-xs text-surface-500">
                By continuing, you agree to our{' '}
                <Link href="/privacy" className="text-brand-700 hover:underline font-semibold">Privacy Policy</Link>
                {' '}and{' '}
                <Link href="/terms" className="text-brand-700 hover:underline font-semibold">Terms of Service</Link>.
              </p>

              {/* What happens after you sign in */}
              <div className="mt-5 rounded-2xl border border-surface-200 bg-white p-4 shadow-card">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-500 mb-3">
                  After you sign in
                </p>
                <ol className="space-y-2.5">
                  {[
                    { n: '1', text: 'Connect Instagram with one-click Meta OAuth' },
                    { n: '2', text: 'Pick a Reel and set your keyword' },
                    { n: '3', text: 'Comments turn into DMs automatically' },
                  ].map((s) => (
                    <li key={s.n} className="flex items-center gap-2.5 text-[13px] text-surface-700">
                      <span className="w-5 h-5 rounded-full bg-brand-50 border border-brand-100 text-brand-700 text-[11px] font-extrabold flex items-center justify-center shrink-0">
                        {s.n}
                      </span>
                      <span>{s.text}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
