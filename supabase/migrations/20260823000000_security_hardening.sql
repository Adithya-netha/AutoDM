-- ============================================================
-- Migration: 20260823000000_security_hardening.sql
--
-- Deploy order matters: ship the application code that stops
-- reading/writing instagram_accounts.access_token BEFORE running
-- this migration (this file drops that column).
--
-- 1. create_campaign_atomic — SECURITY FIXES:
--    a) Bind p_user_id to the calling session (auth.uid()) so one
--       authenticated user cannot create campaigns attributed to
--       another user (IDOR via EXECUTE on a SECURITY DEFINER fn).
--    b) Verify p_ig_account_id belongs to p_user_id so an attacker
--       cannot attach their campaign to someone else's connected
--       Instagram account (would send DMs from the victim account).
--    c) Lock EXECUTE down to authenticated + service_role.
-- 2. Drop legacy access_token column from instagram_accounts
--    (full cutover — tokens now live only in instagram_tokens).
-- 3. Tighten RLS policies:
--    a) campaigns: drop INSERT policy — direct inserts by users
--       bypassed the plan-cap enforcement done in the atomic RPC.
--       UPDATE/DELETE stay (owner pause/delete flows use them).
--    b) instagram_accounts: drop INSERT/UPDATE/DELETE policies —
--       all writes happen via service role (OAuth callback, workers).
--       SELECT stays for dashboard metadata (token column is gone).
-- 4. bulk_update_* stats RPCs: revoke from public/anon/authenticated,
--    grant to service_role only.
-- ============================================================

-- ------------------------------------------------------------
-- 1a + 1b. Recreate create_campaign_atomic with caller binding
--          and IG-account ownership verification
-- ------------------------------------------------------------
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
  -- 0. SECURITY: only allow acting on behalf of the calling user.
  if p_user_id is null or p_user_id <> auth.uid() then
    raise exception 'FORBIDDEN: p_user_id must match the authenticated user.';
  end if;

  -- 0b. SECURITY: the Instagram account must belong to the caller.
  if not exists (
    select 1 from public.instagram_accounts a
    where a.id = p_ig_account_id and a.user_id = p_user_id
  ) then
    raise exception 'FORBIDDEN: Instagram account does not belong to the caller.';
  end if;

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

-- Lock down who may execute the definer function.
revoke execute on function public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) from public;
revoke execute on function public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) from anon;
grant execute on function public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) to service_role;

-- ------------------------------------------------------------
-- 1c/2. Full token cutover: drop the legacy column.
--       Tokens live exclusively in public.instagram_tokens
--       (service-role-only RLS). Requires app cutover deployed first.
-- ------------------------------------------------------------
alter table public.instagram_accounts drop column if exists access_token;

-- ------------------------------------------------------------
-- 3a. campaigns: remove user-facing INSERT (plan caps enforced by RPC)
-- ------------------------------------------------------------
drop policy if exists campaigns_insert_own on public.campaigns;

-- ------------------------------------------------------------
-- 3b. instagram_accounts: writes are service-role only
-- ------------------------------------------------------------
drop policy if exists ig_insert_own on public.instagram_accounts;
drop policy if exists ig_update_own on public.instagram_accounts;
drop policy if exists ig_delete_own on public.instagram_accounts;

-- ------------------------------------------------------------
-- 4. Stats RPCs are internal worker machinery — service_role only
-- ------------------------------------------------------------
revoke execute on function public.bulk_update_campaign_stats(jsonb) from public;
revoke execute on function public.bulk_update_campaign_stats(jsonb) from anon;
revoke execute on function public.bulk_update_campaign_stats(jsonb) from authenticated;
grant execute on function public.bulk_update_campaign_stats(jsonb) to service_role;

revoke execute on function public.bulk_update_subscription_stats(jsonb) from public;
revoke execute on function public.bulk_update_subscription_stats(jsonb) from anon;
revoke execute on function public.bulk_update_subscription_stats(jsonb) from authenticated;
grant execute on function public.bulk_update_subscription_stats(jsonb) to service_role;
