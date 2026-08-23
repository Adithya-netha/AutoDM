-- ============================================================
-- Migration: 20260824000000_ig_status_and_data_deletion.sql
--
-- 1. instagram_accounts.connection_status:
--    The OAuth callback marks a user's OTHER connected IG accounts as
--    'disconnected' after a new connect succeeds. The init CHECK constraint
--    only allowed ('connected','needs_reconnect','expired'), so that update
--    failed silently. Extend the allowed set.
--
-- 2. TABLE: data_deletion_requests
--    Backing store for the Meta "Data Deletion Request Callback"
--    (required by Meta App Review for production apps):
--    POST /api/webhooks/data-deletion records requests here and returns
--    a confirmation_code + status URL to the user.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Allow 'disconnected' in connection_status
-- ------------------------------------------------------------
alter table public.instagram_accounts
  drop constraint if exists instagram_accounts_connection_status_check;

alter table public.instagram_accounts
  add constraint instagram_accounts_connection_status_check
  check (connection_status in ('connected', 'needs_reconnect', 'expired', 'disconnected'));

-- ------------------------------------------------------------
-- 2. Data deletion requests (Meta compliance)
-- ------------------------------------------------------------
create table if not exists public.data_deletion_requests (
  id                uuid primary key default gen_random_uuid(),
  -- Meta-scoped user id from the signed_request payload
  meta_user_id      text not null,
  -- Code returned to the user so they can track the request
  confirmation_code uuid not null default gen_random_uuid() unique,
  status            text not null default 'pending'
    check (status in ('pending', 'completed')),
  requested_at      timestamptz not null default now(),
  processed_at      timestamptz,
  updated_at        timestamptz not null default now(),
  unique (meta_user_id)
);

create index data_deletion_requests_confirmation_code_idx
  on public.data_deletion_requests (confirmation_code);

-- No access for anon/authenticated: written and read exclusively via the
-- service role (RLS enabled with no policies = deny all except service role).
alter table public.data_deletion_requests enable row level security;
