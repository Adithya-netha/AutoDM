'use server';

import { createNextServerClient, createServiceClient } from '@AutoDM/db';
import { cookies, headers } from 'next/headers';
import { getWebRedis, ensureConnected } from '../../lib/redis';
import { sendSignupVerificationEmail, sendPasswordResetEmail } from '../../lib/email/resend';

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

async function checkAuthRateLimit(email: string): Promise<{ allowed: boolean; error?: string }> {
  const redis = getWebRedis();
  if (!redis) {
    // Fail open if Redis is not configured or offline so legitimate users aren't locked out
    return { allowed: true };
  }

  try {
    await ensureConnected(redis);

    const windowSec = parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS || '900', 10);
    const maxIp = parseInt(process.env.AUTH_RATE_LIMIT_IP_MAX || '10', 10);
    const maxEmail = parseInt(process.env.AUTH_RATE_LIMIT_EMAIL_MAX || '5', 10);

    const clientIp = await getClientIp();
    const cleanEmail = email.trim().toLowerCase();

    const ipKey = `rl:auth:ip:${clientIp}`;
    const emailKey = `rl:auth:email:${cleanEmail}`;

    const pipeline = redis.pipeline();
    pipeline.incr(ipKey);
    pipeline.expire(ipKey, windowSec, 'NX');
    pipeline.incr(emailKey);
    pipeline.expire(emailKey, windowSec, 'NX');

    const results = await pipeline.exec();
    const ipAttempts = (results?.[0]?.[1] as number) || 1;
    const emailAttempts = (results?.[2]?.[1] as number) || 1;

    const windowMinutes = Math.max(1, Math.ceil(windowSec / 60));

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
    console.error('[Auth Rate Limiter] Transient Redis error:', err);
    return { allowed: true }; // Fail open on Redis error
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
  const raw = process.env.NEXT_PUBLIC_APP_URL;
  if (!raw) return 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return 'http://localhost:3000';
    return parsed.origin;
  } catch {
    return 'http://localhost:3000';
  }
}

function buildAuthCallbackUrl(params: {
  appUrl: string;
  hashedToken?: string;
  fallbackActionLink?: string;
  type: 'signup' | 'recovery' | 'email';
  next?: string;
}): string {
  if (params.hashedToken) {
    const search = new URLSearchParams({
      token_hash: params.hashedToken,
      type: params.type,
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
      console.warn('[Auth] Sign-in rejected: email not confirmed for:', cleanEmail);
      return { error: 'email_not_confirmed', email: cleanEmail };
    }

    // Mask user-enumeration signals: never reveal whether an account exists
    console.warn('[Auth] Sign-in rejected:', error.message);
    return { error: 'Invalid email or password.' };
  }

  // 2. Clear email rate limit strikes upon successful login
  await clearEmailAuthRateLimit(cleanEmail);

  console.log(`[Auth] Sign-in successful for: ${cleanEmail}`);
  return { success: true };
}

export async function signUpWithPassword(email: string, password: string): Promise<{
  success?: boolean;
  error?: string;
  email?: string;
  needsVerification?: boolean;
}> {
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

  const appUrl = getValidatedAppUrl();
  const supabaseAdmin = createServiceClient();

  // 2. Generate secure signup verification link via Supabase Admin API
  const { data, error } = await supabaseAdmin.auth.admin.generateLink({
    type: 'signup',
    email: cleanEmail,
    password,
    options: {
      redirectTo: `${appUrl}/auth/callback`,
    },
  });

  const verificationUrl = buildAuthCallbackUrl({
    appUrl,
    hashedToken: data?.properties?.hashed_token,
    fallbackActionLink: data?.properties?.action_link,
    type: 'signup',
  });

  // Handle case where user is already registered in auth.users
  if (error) {
    const errorMsg = error.message.toLowerCase();
    if (errorMsg.includes('already registered') || errorMsg.includes('exists')) {
      return {
        error: 'An account with this email already exists. Please sign in with your password instead.',
      };
    }
    console.warn('[Auth] Supabase link generation failed:', error.message);
    return {
      error: error.message || 'Failed to create account. Please try again.',
    };
  }

  // 3. Dispatch verification email via Resend
  if (verificationUrl) {
    const emailResult = await sendSignupVerificationEmail({
      to: cleanEmail,
      verificationUrl,
    });

    if (!emailResult.success) {
      console.error('[Auth] Failed to dispatch verification email via Resend:', emailResult.error);
      return {
        error: 'Failed to send verification email. Please check your email address or try again later.',
      };
    }
  }

  console.log(`[Auth] Signup verification dispatched via Resend for: ${cleanEmail}`);
  return { success: true, email: cleanEmail, needsVerification: true };
}

export async function resendVerificationEmail(email: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  const cleanEmail = email.trim().toLowerCase();

  const rateLimit = await checkAuthRateLimit(cleanEmail);
  if (!rateLimit.allowed) {
    return { error: rateLimit.error };
  }

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Please enter a valid email address.' };
  }

  const appUrl = getValidatedAppUrl();
  const supabaseAdmin = createServiceClient();

  const { data, error } = await supabaseAdmin.auth.admin.generateLink({
    type: 'magiclink',
    email: cleanEmail,
    options: {
      redirectTo: `${appUrl}/auth/callback`,
    },
  });

  if (error || (!data?.properties?.hashed_token && !data?.properties?.action_link)) {
    // Anti-enumeration: return success to avoid leaking user existence
    console.warn('[Auth] Resend verification link generation failed:', error?.message);
    return { success: true };
  }

  const verificationUrl = buildAuthCallbackUrl({
    appUrl,
    hashedToken: data?.properties?.hashed_token,
    fallbackActionLink: data?.properties?.action_link,
    type: 'email',
  });

  const emailResult = await sendSignupVerificationEmail({
    to: cleanEmail,
    verificationUrl,
  });

  if (!emailResult.success) {
    return { error: 'Failed to send verification email. Please try again later.' };
  }

  console.log(`[Auth] Verification email resent via Resend to: ${cleanEmail}`);
  return { success: true };
}

/**
 * Requests a password reset link sent via Resend with a 15-minute token.
 */
export async function requestPasswordReset(email: string): Promise<{
  success?: boolean;
  error?: string;
  email?: string;
}> {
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
    console.warn('[Auth] Password reset link generation rejected:', error?.message);
    return { success: true, email: cleanEmail };
  }

  const resetUrl = buildAuthCallbackUrl({
    appUrl,
    hashedToken: data?.properties?.hashed_token,
    fallbackActionLink: data?.properties?.action_link,
    type: 'recovery',
    next: '/reset-password',
  });

  // 3. Dispatch recovery email via Resend
  const emailResult = await sendPasswordResetEmail({
    to: cleanEmail,
    resetUrl,
  });

  if (!emailResult.success) {
    console.error('[Auth] Failed to dispatch password reset email via Resend:', emailResult.error);
    return { error: 'Failed to send password reset email. Please try again later.' };
  }

  console.log(`[Auth] Password reset email dispatched via Resend for: ${cleanEmail}`);
  return { success: true, email: cleanEmail };
}

/**
 * Updates the user's password using the authenticated recovery session.
 */
export async function updateUserPassword(password: string): Promise<{
  success?: boolean;
  error?: string;
}> {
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
    console.error('[Auth] Password update failed:', error.message);
    return { error: error.message || 'Failed to update password. Link may have expired.' };
  }

  console.log('[Auth] User password updated successfully');
  return { success: true };
}

export async function deleteAccount(): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Unauthorized. Please sign in.' };
  }

  try {
    const { deleteUserAccountPermanently } = await import('../../lib/data-deletion');
    const result = await deleteUserAccountPermanently(user.id);
    if (!result.success) {
      return { error: result.error || 'Failed to delete account.' };
    }

    await supabase.auth.signOut();
    return { success: true };
  } catch (err) {
    console.error('Failed to delete user account:', err);
    return { error: 'Failed to delete account. Please try again.' };
  }
}
