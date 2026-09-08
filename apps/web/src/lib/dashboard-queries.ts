// apps/web/src/lib/dashboard-queries.ts
// Per-request deduplicated Supabase reads for the dashboard tree.
//
// The dashboard layout and its child pages previously issued identical
// queries for the same user (auth.getUser, subscriptions, instagram_accounts)
// — up to 5 SQL roundtrips per navigation. Wrapping them in React's cache()
// collapses duplicates into one query per request while keeping each call
// site simple.

import { cache } from 'react';
import { cookies } from 'next/headers';
import { createNextServerClient } from '@AutoDM/db';

/** Authenticated dashboard user (or null). Deduplicated per request. */
export const getDashboardUser = cache(async () => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/** Full subscription row for the user. Deduplicated per request. */
export const getDashboardSubscription = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  const { data } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  return data ?? null;
});

/**
 * Primary (most recently connected) Instagram account metadata.
 * Never exposes access_token. Deduplicated per request.
 */
export const getDashboardIgAccount = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  // 1. Prioritize currently connected account
  const { data: connectedAccount } = await supabase
    .from('instagram_accounts')
    .select('id, ig_business_account_id, connection_status, token_expires_at')
    .eq('user_id', userId)
    .eq('connection_status', 'connected')
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (connectedAccount) {
    return connectedAccount;
  }

  // 2. Fallback to the most recently updated account (even if disconnected/expired)
  const { data: recentAccount } = await supabase
    .from('instagram_accounts')
    .select('id, ig_business_account_id, connection_status, token_expires_at')
    .eq('user_id', userId)
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return recentAccount ?? null;
});

/** Most recent campaigns for the dashboard list. Deduplicated per request. */
export const getDashboardCampaigns = cache(async (userId: string, limit: number) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  const { data } = await supabase
    .from('campaigns')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  return data ?? [];
});

/** Total campaign count for the user. Deduplicated per request. */
export const getDashboardCampaignCount = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  const { count } = await supabase
    .from('campaigns')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  return count ?? 0;
});
