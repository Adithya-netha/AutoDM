-- ============================================================
-- AutoDM — Initial Schema + RLS
-- Migration: 20260731000000_init.sql
-- Spec reference: §6.1 (schema) + §6.2 (RLS)
-- ============================================================

-- Extensions
create extension if not exists "pgcrypto";
-- pgcrypto provides gen_random_uuid() used in primary keys.
-- pgsodium is used for token encryption if available on the project.
-- Practical approach for access_token: column is readable only by
-- service role (bypasses RLS). Authenticated users MUST NOT select
-- access_token via the anon/user JWT — enforced by app convention +
-- never projecting it in client queries (see packages/db/src/types.ts).

-- ============================================================
-- TABLE: users
-- Mirrors auth.users; created automatically by handle_new_user trigger.
-- ============================================================
create table public.users (
  id          uuid        primary key references auth.users (id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ============================================================
-- TABLE: instagram_accounts
-- One connected IG Professional account per user (v1 product rule:
-- enforce max 1 in app logic, not DB constraint).
-- SECURITY: access_token is service-role-only at the application layer.
-- ============================================================
create table public.instagram_accounts (
  id                      uuid        primary key default gen_random_uuid(),
  user_id                 uuid        not null references public.users (id) on delete cascade,
  ig_business_account_id  text        not null,
  ig_page_id              text        not null,
  -- Long-lived user/page token.
  -- ONLY service role may SELECT this column in application code.
  -- Authenticated JWT queries must never project this column.
  access_token            text        not null,
  token_expires_at        timestamptz,
  connected_at            timestamptz not null default now(),
  connection_status       text        not null default 'connected'
    check (connection_status in ('connected', 'needs_reconnect', 'expired')),
  updated_at              timestamptz not null default now(),
  unique (user_id, ig_business_account_id)
);

create index instagram_accounts_user_id_idx on public.instagram_accounts (user_id);

-- ============================================================
-- TABLE: campaigns
-- One campaign = one post + keyword + reply template.
-- ============================================================
create table public.campaigns (
  id                        uuid        primary key default gen_random_uuid(),
  user_id                   uuid        not null references public.users (id) on delete cascade,
  ig_account_id             uuid        not null references public.instagram_accounts (id) on delete cascade,
  trigger_post_id           text        not null,  -- Instagram media id
  trigger_post_permalink    text,                  -- optional, for UI display
  trigger_post_thumbnail_url text,                 -- optional, for UI thumbnail
  trigger_keyword           text        not null,
  reply_message             text        not null,
  reply_link                text,
  status                    text        not null default 'active'
    check (status in ('active', 'paused')),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create index campaigns_user_id_idx      on public.campaigns (user_id);
create index campaigns_post_status_idx  on public.campaigns (trigger_post_id, status);
create index campaigns_ig_account_id_idx on public.campaigns (ig_account_id);

-- ============================================================
-- TABLE: message_log
-- One row per send attempt. comment_id is the idempotency key —
-- only one processed outcome (sent/failed/rate_limited) per comment.
-- user_id is denormalized to enable fast monthly quota counts.
-- Inserts: service role only. Authenticated users may SELECT own rows.
-- ============================================================
create table public.message_log (
  id                    uuid        primary key default gen_random_uuid(),
  campaign_id           uuid        not null references public.campaigns (id) on delete cascade,
  user_id               uuid        not null references public.users (id) on delete cascade,
  comment_id            text        not null,
  recipient_ig_scoped_id text       not null,
  sent_at               timestamptz not null default now(),
  status                text        not null
    check (status in ('sent', 'failed', 'rate_limited')),
  meta_error            text,
  unique (comment_id)   -- idempotency: one outcome per comment across all campaigns
);

create index message_log_campaign_id_idx  on public.message_log (campaign_id);
create index message_log_user_month_idx   on public.message_log (user_id, sent_at);

-- ============================================================
-- TABLE: subscriptions
-- One row per user; seeded with plan=free,status=inactive by trigger.
-- Updates: service role only (Dodo webhook handler).
-- ============================================================
create table public.subscriptions (
  id                    uuid        primary key default gen_random_uuid(),
  user_id               uuid        not null unique references public.users (id) on delete cascade,
  dodo_customer_id      text,
  dodo_subscription_id  text,
  plan                  text        not null default 'free'
    check (plan in ('free', 'pro')),
  status                text        not null default 'inactive'
    check (status in ('inactive', 'active', 'on_hold', 'cancelled', 'expired')),
  renews_at             timestamptz,
  raw_status            text,        -- last provider status string for debugging
  updated_at            timestamptz not null default now(),
  created_at            timestamptz not null default now()
);

-- ============================================================
-- TABLE: webhook_events
-- Idempotency ledger for Meta + Dodo webhook deliveries.
-- No access for authenticated users — service role only.
-- ============================================================
create table public.webhook_events (
  id           uuid        primary key default gen_random_uuid(),
  source       text        not null check (source in ('meta', 'dodo')),
  external_id  text        not null,  -- Meta comment id OR Dodo webhook-id header
  received_at  timestamptz not null default now(),
  processed_at timestamptz,
  unique (source, external_id)
);

-- ============================================================
-- TABLE: dead_letters
-- Queue messages that exhausted all retries land here.
-- No access for authenticated users — service role only.
-- ============================================================
create table public.dead_letters (
  id          uuid        primary key default gen_random_uuid(),
  queue_name  text        not null,
  payload     jsonb       not null,
  error       text,
  created_at  timestamptz not null default now()
);

-- ============================================================
-- TRIGGER: handle_new_user
-- Auto-creates public.users + free subscriptions row on auth signup.
-- security definer so it can insert into public tables from auth schema.
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'inactive')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.users              enable row level security;
alter table public.instagram_accounts enable row level security;
alter table public.campaigns          enable row level security;
alter table public.message_log        enable row level security;
alter table public.subscriptions      enable row level security;
alter table public.webhook_events     enable row level security;
alter table public.dead_letters       enable row level security;

-- -------------------------------------------------------
-- users: own row only
-- -------------------------------------------------------
create policy users_select_own on public.users
  for select using (id = auth.uid());

create policy users_update_own on public.users
  for update using (id = auth.uid());

-- -------------------------------------------------------
-- instagram_accounts: full CRUD on own rows.
-- IMPORTANT: application code must NEVER project access_token
-- when using the anon/user JWT. Service role bypasses RLS.
-- -------------------------------------------------------
create policy ig_select_own on public.instagram_accounts
  for select using (user_id = auth.uid());

create policy ig_insert_own on public.instagram_accounts
  for insert with check (user_id = auth.uid());

create policy ig_update_own on public.instagram_accounts
  for update using (user_id = auth.uid());

create policy ig_delete_own on public.instagram_accounts
  for delete using (user_id = auth.uid());

-- -------------------------------------------------------
-- campaigns: full CRUD on own rows
-- -------------------------------------------------------
create policy campaigns_select_own on public.campaigns
  for select using (user_id = auth.uid());

create policy campaigns_insert_own on public.campaigns
  for insert with check (user_id = auth.uid());

create policy campaigns_update_own on public.campaigns
  for update using (user_id = auth.uid());

create policy campaigns_delete_own on public.campaigns
  for delete using (user_id = auth.uid());

-- -------------------------------------------------------
-- message_log: authenticated users may SELECT own rows for
-- dashboard counts. NO insert/update/delete for authenticated.
-- All writes go through service role (queue-consumer).
-- -------------------------------------------------------
create policy message_log_select_own on public.message_log
  for select using (user_id = auth.uid());

-- -------------------------------------------------------
-- subscriptions: user may SELECT own row; updates via service role only
-- -------------------------------------------------------
create policy subscriptions_select_own on public.subscriptions
  for select using (user_id = auth.uid());

-- -------------------------------------------------------
-- webhook_events: no access for authenticated (service role only)
-- dead_letters:   no access for authenticated (service role only)
-- (no policies created = deny by default when RLS is enabled)
-- -------------------------------------------------------
