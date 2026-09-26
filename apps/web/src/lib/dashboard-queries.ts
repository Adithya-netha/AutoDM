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
 * Primary (most recently connected) Instagram account metadata.
 * Never exposes access_token. Deduplicated per request.
 *
 * Single roundtrip: fetch the most recent accounts and prefer the connected
 * one in JS. Users realistically hold a handful of linked accounts, so a
 * small limit covers the old two-query (connected → fallback) behavior.
 */
export const getDashboardIgAccount = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { data: accounts } = await supabase
    .from('instagram_accounts')
    .select('id, ig_business_account_id, connection_status, token_expires_at')
    .eq('user_id', userId)
    .order('connected_at', { ascending: false })
    .limit(10);

  if (!accounts || accounts.length === 0) {
    return null;
  }

  return accounts.find((a) => a.connection_status === 'connected') ?? accounts[0];
});

/** Recent campaigns for the dashboard list. Deduplicated per request. */
export const getDashboardCampaigns = cache(async (userId: string, limit: number) => {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);
  // Narrow projection matching exactly what dashboard/page.tsx maps into
  // CampaignWithStats — avoids shipping reply bodies wider than needed and
  // any provider/internal columns on every dashboard load.
  const { data } = await supabase
    .from('campaigns')
    .select('id, name, trigger_type, trigger_post_id, trigger_post_permalink, trigger_post_thumbnail_url, trigger_keyword, match_all_comments, reply_message, reply_link, status, created_at, updated_at, dms_sent_count, lead_capture_enabled, leads_count')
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
