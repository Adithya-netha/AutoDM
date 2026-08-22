'use server';

import { createNextServerClient } from '@AutoDM/db';
import { cookies, headers } from 'next/headers';
import IORedis from 'ioredis';

let webRedisClient: IORedis | null = null;
function getWebRedis(): IORedis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!webRedisClient) {
    webRedisClient = new IORedis(url, { maxRetriesPerRequest: 1, lazyConnect: true });
  }
  return webRedisClient;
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

async function checkAuthRateLimit(email: string): Promise<{ allowed: boolean; error?: string }> {
  const redis = getWebRedis();
  if (!redis) {
    // Fail open if Redis is not configured or offline so legitimate users aren't locked out
    return { allowed: true };
  }

  try {
    if (redis.status === 'wait') {
      await redis.connect().catch(() => {});
    }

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
    if (redis.status === 'wait') {
      await redis.connect().catch(() => {});
    }
    const cleanEmail = email.trim().toLowerCase();
    await redis.del(`rl:auth:email:${cleanEmail}`).catch(() => {});
  } catch {
    // Non-blocking cleanup
  }
}

/**
 * Validates the canonical app URL used for OAuth/email redirects.
 * Returns null when unset or malformed so callers can fall back safely.
 */
function getValidatedAppUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_APP_URL;
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    // Strip any trailing slash to keep redirect construction deterministic
    return parsed.origin;
  } catch {
    return null;
  }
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

export async function signInWithPassword(email: string, password: string) {
  // 1. Enforce Redis Rate Limits before hitting Supabase
  const rateLimit = await checkAuthRateLimit(email);
  if (!rateLimit.allowed) {
    return { error: rateLimit.error };
  }

  const validationError = validateCredentials(email, password);
  if (validationError) {
    return { error: validationError };
  }

  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) {
    // Mask user-enumeration signals: never reveal whether an account exists
    console.warn('[Auth] Sign-in rejected:', error.message);
    return { error: 'Invalid email or password.' };
  }

  // 2. Clear email rate limit strikes upon successful login
  await clearEmailAuthRateLimit(email);

  return { success: true };
}

export async function signUpWithPassword(email: string, password: string) {
  // 1. Enforce Redis Rate Limits before hitting Supabase
  const rateLimit = await checkAuthRateLimit(email);
  if (!rateLimit.allowed) {
    return { error: rateLimit.error };
  }

  const validationError = validateCredentials(email, password);
  if (validationError) {
    return { error: validationError };
  }

  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const appUrl = getValidatedAppUrl();

  const { error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: appUrl
      ? { emailRedirectTo: `${appUrl}/auth/callback` }
      : undefined,
  });

  if (error) {
    // Anti-enumeration: respond identically whether or not the account exists
    console.warn('[Auth] Sign-up rejected:', error.message);
    return { success: true };
  }

  return { success: true };
}

