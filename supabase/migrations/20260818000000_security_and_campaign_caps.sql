-- ============================================================
-- Migration: 20260818000000_security_and_campaign_caps.sql
-- 1. Create instagram_tokens table with service-role-only RLS
-- 2. Backfill existing tokens
-- 3. Atomic campaign creation RPC with subscription lock
-- ============================================================

-- 1. Table for isolated Instagram access tokens
create table if not exists public.instagram_tokens (
  account_id   uuid        primary key references public.instagram_accounts (id) on delete cascade,
  access_token text        not null,
  updated_at   timestamptz not null default now()
);

-- Enable RLS with NO policies for authenticated users (service role only)
alter table public.instagram_tokens enable row level security;

-- 2. Backfill tokens from instagram_accounts
insert into public.instagram_tokens (account_id, access_token, updated_at)
select id, access_token, updated_at
from public.instagram_accounts
where access_token is not null and access_token <> ''
on conflict (account_id) do update
set access_token = excluded.access_token,
    updated_at = excluded.updated_at;

-- Allow access_token in instagram_accounts to be nullable for future cutover
alter table public.instagram_accounts alter column access_token drop not null;

-- 3. Atomic campaign creation procedure enforcing plan limit at DB level
create or replace function public.create_campaign_atomic(
  p_user_id uuid,
  p_ig_account_id uuid,
  p_trigger_post_id text,
  p_trigger_post_permalink text,
  p_trigger_post_thumbnail_url text,
  p_trigger_keyword text,
  p_reply_message text,
  p_reply_link text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub record;
  v_campaign_count int;
  v_new_id uuid;
begin
  -- 1. Lock subscription row to prevent concurrent race condition (TOCTOU)
  select plan, status into v_sub
  from public.subscriptions
  where user_id = p_user_id
  for update;

  -- 2. Count current campaigns
  select count(*) into v_campaign_count
  from public.campaigns
  where user_id = p_user_id;

  -- 3. Enforce Free tier 1-campaign limit
  if (v_sub.plan is null or v_sub.plan <> 'pro' or v_sub.status <> 'active') and v_campaign_count >= 1 then
    raise exception 'PLAN_LIMIT_REACHED: Free tier is limited to 1 active campaign.';
  end if;

  -- 4. Insert new campaign
  insert into public.campaigns (
    user_id,
    ig_account_id,
    trigger_post_id,
    trigger_post_permalink,
    trigger_post_thumbnail_url,
    trigger_keyword,
    reply_message,
    reply_link,
    status
  ) values (
    p_user_id,
    p_ig_account_id,
    p_trigger_post_id,
    p_trigger_post_permalink,
    p_trigger_post_thumbnail_url,
    p_trigger_keyword,
    p_reply_message,
    p_reply_link,
    'active'
  ) returning id into v_new_id;

  return v_new_id;
end;
$$;
