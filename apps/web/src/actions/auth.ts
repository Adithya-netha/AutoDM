'use server';

import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { createLogger } from '@AutoDM/shared';
import { getStaticAppOrigin } from '@/lib/safe-url';
import { cookies, headers } from 'next/headers';
import { getWebRedis, ensureConnected } from '@/lib/redis';
import { sendSignupVerificationEmail, sendPasswordResetEmail } from '@/lib/email/resend';
import { sanitizeUserFacingError } from '@/lib/error-utils';

const log = createLogger('Web.Auth');

interface MemoryRateLimitEntry {
  count: number;
  resetAt: number;
}
const memoryRateLimiter = new Map<string, MemoryRateLimitEntry>();

// Opt-2: atomic INCR + guaranteed TTL in one Lua step. The old
// INCR/EXPIRE pipeline could orphan keys without a TTL (locking users
// out permanently); this also heals pre-existing TTL-less keys.
const AUTH_LIMIT_LUA = `
local counts = {}
for i, key in ipairs(KEYS) do
  local c = redis.call('INCR', key)
  if c == 1 or redis.call('TTL', key) == -1 then
    redis.call('EXPIRE', key, ARGV[1])
  end
  counts[i] = c
end
return counts
`;

function checkMemoryRateLimit(key: string, max: number, windowSec: number): boolean {
  const now = Date.now();
  const entry = memoryRateLimiter.get(key);
  if (!entry || now > entry.resetAt) {
    memoryRateLimiter.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    if (memoryRateLimiter.size > 2000) {
      for (const [k, v] of memoryRateLimiter.entries()) {
        if (now > v.resetAt) memoryRateLimiter.delete(k);
      }
    }
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}

async function getClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get('x-forwarded-for');
    const realIp = headerList.get('x-real-ip');
    const cfConnectingIp = headerList.get('cf-connecting-ip');

    if (cfConnectingIp) return cfConnectingIp.trim();
    if (forwarded) return forwarded.split(',')[0].trim();
    if (realIp) return realIp.trim();
  } catch {
    // If headers() is unavailable in certain test contexts
  }
  return 'unknown_client_ip';
}

async function checkAuthRateLimit(email: string): Promise<{ allowed: boolean; error?: string; degraded?: boolean }> {
  const windowSec = parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS || '900', 10);
  const windowMinutes = Math.max(1, Math.ceil(windowSec / 60));
  const maxIp = parseInt(process.env.AUTH_RATE_LIMIT_IP_MAX || '10', 10);
  const maxEmail = parseInt(process.env.AUTH_RATE_LIMIT_EMAIL_MAX || '5', 10);

  const clientIp = await getClientIp();
  const cleanEmail = email.trim().toLowerCase();

  const redis = getWebRedis();
  if (!redis) {
    // In-memory fallback if Redis is not configured or offline.
    // M3: flagged as degraded — OTP verification refuses degraded mode
    // (fail-closed) since per-instance counters reset on restart.
    const allowedIp = checkMemoryRateLimit(`ip:${clientIp}`, maxIp, windowSec);
    const allowedEmail = checkMemoryRateLimit(`email:${cleanEmail}`, maxEmail, windowSec);
    if (!allowedIp || !allowedEmail) {
      return {
        allowed: false,
        error: `Too many attempts. Please try again in ${windowMinutes} minutes.`,
        degraded: true,
      };
    }
    return { allowed: true, degraded: true };
  }

  try {
    await ensureConnected(redis);

    const ipKey = `rl:auth:ip:${clientIp}`;
    const emailKey = `rl:auth:email:${cleanEmail}`;

    const counts = (await redis.eval(AUTH_LIMIT_LUA, 2, ipKey, emailKey, String(windowSec))) as number[];
    const ipAttempts = counts?.[0] || 1;
    const emailAttempts = counts?.[1] || 1;

    if (ipAttempts > maxIp) {
      return {
        allowed: false,
        error: `Too many attempts from your device or network. Please try again in ${windowMinutes} minutes.`,
      };
    }

    if (emailAttempts > maxEmail) {
      return {
        allowed: false,
        error: `Too many attempts for this account. Please try again in ${windowMinutes} minutes.`,
      };
    }

    return { allowed: true };
  } catch (err) {
    log.warn('Redis rate limit check failed — engaging in-memory fallback', { err });
    const allowedIp = checkMemoryRateLimit(`ip:${clientIp}`, maxIp, windowSec);
    const allowedEmail = checkMemoryRateLimit(`email:${cleanEmail}`, maxEmail, windowSec);
    if (!allowedIp || !allowedEmail) {
      return {
        allowed: false,
        error: `Too many attempts. Please try again in ${windowMinutes} minutes.`,
        degraded: true,
      };
    }
    return { allowed: true, degraded: true };
  }
}

async function clearEmailAuthRateLimit(email: string) {
  try {
    const redis = getWebRedis();
    if (!redis) return;
    await ensureConnected(redis);
    const cleanEmail = email.trim().toLowerCase();
    await redis.del(`rl:auth:email:${cleanEmail}`).catch(() => {});
  } catch {
    // Non-blocking cleanup
  }
}
/**
 * Validates the canonical app URL used for OAuth/email redirects.
 * Returns fallback when unset or malformed so callers can fall back safely.
 */
function getValidatedAppUrl(): string {
  return getStaticAppOrigin();
}

function buildPasswordRecoveryUrl(params: {
  appUrl: string;
  hashedToken?: string;
  fallbackActionLink?: string;
  next?: string;
}): string {
  if (params.hashedToken) {
    const search = new URLSearchParams({
      token_hash: params.hashedToken,
      type: 'recovery',
    });
    if (params.next) {
      search.set('next', params.next);
    }
    return `${params.appUrl}/auth/callback?${search.toString()}`;
  }
  return params.fallbackActionLink || `${params.appUrl}/login`;
}

function validateCredentials(email: string, password: string): string | null {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return 'Please enter a valid email address.';
  }
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 72) {
    return 'Password must be at most 72 characters long.';
  }
  return null;
}

export async function signInWithPassword(email: string, password: string): Promise<{
  success?: boolean;
  error?: string;
  email?: string;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();

    // 1. Enforce Redis Rate Limits before hitting Supabase
    const rateLimit = await checkAuthRateLimit(cleanEmail);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    const validationError = validateCredentials(cleanEmail, password);
    if (validationError) {
      return { error: validationError };
    }

    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('email not confirmed') || error.code === 'email_not_confirmed') {
        log.warn('Sign-in rejected: email not confirmed');
        return { error: 'email_not_confirmed', email: cleanEmail };
      }

      // Mask user-enumeration signals: never reveal whether an account exists
      log.warn('Sign-in rejected', { error: error.message });
      return { error: 'Invalid email or password.' };
    }

    // 2. Clear email rate limit strikes upon successful login
    await clearEmailAuthRateLimit(cleanEmail);

    log.info('Sign-in successful');
    return { success: true };
  } catch (err: unknown) {
    log.error('Sign-in unexpected exception', { err });
    return { error: sanitizeUserFacingError(err) };
  }
}

/**
 * Initiates Google OAuth via Supabase PKCE flow.
 * Returns the authorization URL for client redirection.
 */
export async function signInWithGoogle(): Promise<{ url?: string; error?: string }> {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);
    const appUrl = getValidatedAppUrl();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${appUrl}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error || !data?.url) {
      log.error('Failed to initiate Google OAuth sign-in', { error: error?.message });
      return { error: sanitizeUserFacingError(error?.message, 'Failed to initialize Google login. Please try again.') };
    }

    log.info('Google OAuth authorization URL created successfully');
    return { url: data.url };
  } catch (err: unknown) {
    log.error('Google OAuth unexpected exception', { err });
    return { error: sanitizeUserFacingError(err, 'Failed to initialize Google login. Please try again.') };
  }
}

export async function signUpWithPassword(email: string, password: string): Promise<{
  success?: boolean;
  error?: string;
  email?: string;
  needsVerification?: boolean;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();

    // 1. Enforce Redis Rate Limits
    const rateLimit = await checkAuthRateLimit(cleanEmail);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    const validationError = validateCredentials(cleanEmail, password);
    if (validationError) {
      return { error: validationError };
    }

    const supabaseAdmin = createServiceClient();

    // 2. Generate secure 6-digit signup OTP via Supabase Admin API
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'signup',
      email: cleanEmail,
      password,
    });

    // Handle case where user is already registered in auth.users.
    // M4: generic message — must not reveal whether the email is registered.
    if (error) {
      const errorMsg = error.message.toLowerCase();
      if (errorMsg.includes('already registered') || errorMsg.includes('exists')) {
        log.warn('Signup attempt for existing email', { email: cleanEmail });
        return {
          error: 'Unable to create an account with this email. Please try signing in, or use a different email address.',
        };
      }
      log.warn('Supabase signup OTP generation failed', { error: error.message, email: cleanEmail });
      return {
        error: sanitizeUserFacingError(error.message, 'Failed to create account. Please try again.'),
      };
    }

    const otpCode = data?.properties?.email_otp;
    if (!otpCode) {
      log.error('Supabase admin failed to produce email_otp for signup', { email: cleanEmail });
      return {
        error: 'Failed to generate verification code. Please try again.',
      };
    }

    // 3. Dispatch verification email with strictly the 6-digit OTP via Resend (no magic links)
    const emailResult = await sendSignupVerificationEmail({
      to: cleanEmail,
      otpCode,
    });

    if (!emailResult.success) {
      log.error('Failed to dispatch verification email via Resend', { email: cleanEmail, error: emailResult.error });
      return {
        error: 'Failed to send verification email. Please check your email address or try again later.',
      };
    }

    log.info('Signup verification OTP dispatched via Resend', { email: cleanEmail });
    return { success: true, email: cleanEmail, needsVerification: true };
  } catch (err: unknown) {
    log.error('Signup unexpected exception', { err });
    return { error: sanitizeUserFacingError(err, 'Failed to create account. Please try again.') };
  }
}

export async function resendVerificationEmail(email: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();

    const rateLimit = await checkAuthRateLimit(cleanEmail);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Please enter a valid email address.' };
    }

    const supabaseAdmin = createServiceClient();

    // Generate new 6-digit OTP code for unconfirmed account
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: cleanEmail,
    });

    if (error || !data?.properties?.email_otp) {
      // Anti-enumeration: return success to avoid leaking user existence
      log.warn('Resend verification OTP generation rejected', { error: error?.message, email: cleanEmail });
      return { success: true };
    }

    const otpCode = data.properties.email_otp;

    const emailResult = await sendSignupVerificationEmail({
      to: cleanEmail,
      otpCode,
    });

    if (!emailResult.success) {
      log.error('Failed to resend verification OTP via Resend', { email: cleanEmail, error: emailResult.error });
      return { error: 'Failed to send verification email. Please try again later.' };
    }

    log.info('Resent verification OTP dispatched via Resend', { email: cleanEmail });
    return { success: true };
  } catch (err: unknown) {
    log.error('Resend verification OTP exception', { err });
    return { error: sanitizeUserFacingError(err, 'Failed to send verification email. Please try again later.') };
  }
}

/**
 * Verifies a 6-digit signup OTP code and activates the user session.
 */
export async function verifySignupOtp(
  email: string,
  otpCode: string
): Promise<{
  success?: boolean;
  error?: string;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otpCode.trim().replace(/\D/g, '');

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Please enter a valid email address.' };
    }

    if (!cleanOtp || cleanOtp.length !== 6) {
      return { error: 'Please enter a complete 6-digit verification code.' };
    }

    // Rate-limit OTP attempts to prevent brute-forcing (5 attempts per window).
    // M3: fail closed when the limiter is degraded (Redis down) — per-instance
    // memory counters reset on restart and can't stop distributed guessing.
    const rateLimit = await checkAuthRateLimit(`otp:${cleanEmail}`);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }
    if (rateLimit.degraded) {
      return { error: 'Verification is temporarily unavailable. Please try again in a minute.' };
    }

    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    // 1. Verify 6-digit numeric OTP with type 'signup'
    let { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanOtp,
      type: 'signup',
    });

    // 2. If 'signup' fails (e.g. for resent OTPs generated by admin API), verify with type 'email' or fallback token
    if (error) {
      const fallbackEmail = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanOtp,
        type: 'email',
      });
      if (fallbackEmail.data?.session) {
        data = fallbackEmail.data;
        error = null;
      } else {
        const fallbackOtp = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanOtp,
          type: 'magiclink',
        });
        if (fallbackOtp.data?.session) {
          data = fallbackOtp.data;
          error = null;
        }
      }
    }

    if (error || !data?.session) {
      log.warn('OTP verification failed', { email: cleanEmail, error: error?.message });
      return { error: 'Invalid or expired verification code. Please check your 6-digit code or request a new one.' };
    }

    // Clear rate limits upon successful verification
    await clearEmailAuthRateLimit(`otp:${cleanEmail}`);
    await clearEmailAuthRateLimit(cleanEmail);

    log.info('OTP verification successful, user session active', { userId: data.user?.id });
    return { success: true };
  } catch (err: unknown) {
    log.error('OTP verification exception', { err });
    return { error: sanitizeUserFacingError(err, 'Verification failed. Please try again.') };
  }
}

/**
 * Requests a password reset link sent via Resend with a 15-minute token.
 */
export async function requestPasswordReset(email: string): Promise<{
  success?: boolean;
  error?: string;
  email?: string;
}> {
  try {
    const cleanEmail = email.trim().toLowerCase();

    // 1. Enforce Redis Rate Limits
    const rateLimit = await checkAuthRateLimit(cleanEmail);
    if (!rateLimit.allowed) {
      return { error: rateLimit.error };
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Please enter a valid email address.' };
    }

    const appUrl = getValidatedAppUrl();
    const supabaseAdmin = createServiceClient();

    // 2. Generate recovery link with 15-minute token
    const { data, error } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email: cleanEmail,
      options: {
        redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
      },
    });

    if (error || (!data?.properties?.hashed_token && !data?.properties?.action_link)) {
      // Anti-enumeration: still return success even if account not found
      log.warn('Password reset link generation rejected', { error: error?.message });
      return { success: true, email: cleanEmail };
    }

    const resetUrl = buildPasswordRecoveryUrl({
      appUrl,
      hashedToken: data?.properties?.hashed_token,
      fallbackActionLink: data?.properties?.action_link,
      next: '/reset-password',
    });

    // 3. Dispatch recovery email via Resend
    const emailResult = await sendPasswordResetEmail({
      to: cleanEmail,
      resetUrl,
    });

    if (!emailResult.success) {
      log.error('Failed to dispatch password reset email via Resend', { error: emailResult.error });
      return { error: 'Failed to send password reset email. Please try again later.' };
    }

    log.info('Password reset email dispatched via Resend');
    return { success: true, email: cleanEmail };
  } catch (err: unknown) {
    log.error('Password reset request exception', { err });
    return { error: sanitizeUserFacingError(err, 'Failed to send password reset email. Please try again later.') };
  }
}

/**
 * Updates the user's password using the authenticated recovery session.
 */
export async function updateUserPassword(password: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  try {
    if (!password || password.length < 8) {
      return { error: 'Password must be at least 8 characters long.' };
    }
    if (password.length > 72) {
      return { error: 'Password must be at most 72 characters long.' };
    }

    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    if (error) {
      log.error('Password update failed', { error: error.message });
      const msg = error.message.toLowerCase();
      if (msg.includes('expired') || msg.includes('invalid') || msg.includes('session') || msg.includes('jwt')) {
        return { error: 'Your password reset link is invalid or has expired. Please request a new one from the login page.' };
      }
      return { error: sanitizeUserFacingError(error.message, 'Failed to update password.') };
    }

    log.info('User password updated successfully');
    return { success: true };
  } catch (err: unknown) {
    log.error('Password update exception', { err });
    return { error: sanitizeUserFacingError(err, 'Failed to update password. Please try again.') };
  }
}

export async function deleteAccount(): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  try {
    const { deleteUserAccountPermanently } = await import('@/lib/data-deletion');
    const result = await deleteUserAccountPermanently(user.id);
    if (!result.success) {
      return { error: result.error || 'Failed to delete account.' };
    }

    await supabase.auth.signOut();
    return { success: true };
  } catch (err) {
    log.error('Failed to delete user account', { err });
    return { error: 'Failed to delete account. Please try again.' };
  }
}
