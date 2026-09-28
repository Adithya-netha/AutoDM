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

/** Subscription fields for the dashboard. Deduplicated per request. */
export const getDashboardSubscription = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  // Narrow projection: dashboard only reads plan/status (isProActive),
  // dms_sent_this_month, and per-user overrides (getEffectivePlan).
  // Avoids shipping wide rows (incl. provider metadata) per navigation.
  const { data } = await supabase
    .from('subscriptions')
    .select('user_id, plan, status, dms_sent_this_month, max_campaigns, max_sends_per_month, custom_plan_name')
    .eq('user_id', userId)
    .maybeSingle();
  return data ?? null;
});

/**
 * All connected or linked Instagram accounts for the user with cached username.
 * Deduplicated per request.
 */
export const getDashboardIgAccounts = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { data: accounts } = await supabase
    .from('instagram_accounts')
    .select('id, ig_business_account_id, username, connection_status, token_expires_at, connected_at')
    .eq('user_id', userId)
    .order('connected_at', { ascending: false });

  return accounts ?? [];
});

/**
 * Primary or active Instagram account metadata.
 * Prefers the account specified by the active_ig_account_id cookie,
 * then falls back to the most recently connected account.
 * Never exposes access_token. Deduplicated per request.
 */
export const getDashboardIgAccount = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const activeAccountId = cookieStore.get('active_ig_account_id')?.value;
  const accounts = await getDashboardIgAccounts(userId);

  if (!accounts || accounts.length === 0) {
    return null;
  }

  if (activeAccountId) {
    const active = accounts.find((a) => a.id === activeAccountId && a.connection_status === 'connected');
    if (active) return active;
  }

  return accounts.find((a) => a.connection_status === 'connected') ?? accounts[0];
});

/** Recent campaigns for the dashboard list, optionally filtered by ig_account_id. Deduplicated per request. */
export const getDashboardCampaigns = cache(async (userId: string, limit: number, igAccountId?: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  // Narrow projection matching exactly what dashboard/page.tsx maps into
  // CampaignWithStats — avoids shipping reply bodies wider than needed and
  // any provider/internal columns on every dashboard load.
  let query = supabase
    .from('campaigns')
    .select('id, name, trigger_type, trigger_post_id, trigger_post_permalink, trigger_post_thumbnail_url, trigger_keyword, match_all_comments, reply_message, reply_link, status, created_at, updated_at, dms_sent_count, lead_capture_enabled, leads_count, ig_account_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (igAccountId && igAccountId !== 'all') {
    query = query.eq('ig_account_id', igAccountId);
  }

  const { data } = await query;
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
