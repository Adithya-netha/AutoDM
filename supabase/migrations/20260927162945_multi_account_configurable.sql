-- ============================================================
-- AutoDM Migration: 20260927162945_multi_account_configurable.sql
-- Description:
--   1. Add username to public.instagram_accounts for fast handle rendering
--   2. Add max_ig_accounts to public.plan_configs for admin configurability
--   3. Create active connection index on instagram_accounts
--   4. Update leads foreign key to ON DELETE SET NULL to safeguard captured leads
-- ============================================================

-- 1. Add username column to instagram_accounts
ALTER TABLE public.instagram_accounts
  ADD COLUMN IF NOT EXISTS username text;

-- 2. Add max_ig_accounts column to plan_configs with default 1
ALTER TABLE public.plan_configs
  ADD COLUMN IF NOT EXISTS max_ig_accounts integer DEFAULT 1;

-- Seed default values for existing plans if currently null/default
UPDATE public.plan_configs SET max_ig_accounts = 1 WHERE id = 'free';
UPDATE public.plan_configs SET max_ig_accounts = 3 WHERE id = 'pro';
UPDATE public.plan_configs SET max_ig_accounts = 10 WHERE id = 'max';

-- 3. Create active index for fast user account lookup
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_user_status_active
  ON public.instagram_accounts (user_id, connection_status)
  WHERE connection_status = 'connected';

-- 4. Safeguard leads on account operations: allow NULL ig_account_id and ON DELETE SET NULL
ALTER TABLE public.leads
  ALTER COLUMN ig_account_id DROP NOT NULL;

ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_ig_account_id_fkey;

ALTER TABLE public.leads
  ADD CONSTRAINT leads_ig_account_id_fkey
  FOREIGN KEY (ig_account_id)
  REFERENCES public.instagram_accounts (id)
  ON DELETE SET NULL;
