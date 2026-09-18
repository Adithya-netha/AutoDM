-- supabase/migrations/20260918000000_perf_indexes_and_rls.sql
-- Performance: hot-path indexes + RLS plan-cache fix.
--
-- SAFETY:
-- - All indexes use IF NOT EXISTS with brand-new names (no conflicts with
--   existing: *_user_id_idx, campaigns_post_status_idx, idx_payment_*,
--   data_deletion_requests_confirmation_code_idx).
-- - RLS rewrites are semantics-preserving: `auth.uid()` -> `(select auth.uid())`
--   per Supabase guidance so Postgres caches the auth lookup instead of
--   re-evaluating per row. Policy names, commands, and tables are unchanged.
--   Each DROP is immediately followed by its CREATE in the same transaction,
--   so there is no window with weakened access control.
-- - No column/table changes, no data backfills, no function changes.

-- ============================================================
-- 1. Hot-path indexes
-- ============================================================

-- Purge-by-Meta-user + OAuth lookups filter on ig_business_account_id alone.
-- (The existing UNIQUE(user_id, ig_business_account_id) btree cannot serve
-- ig_business-only filters efficiently.)
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_ig_business_id
  ON public.instagram_accounts (ig_business_account_id);

-- Dashboard IG lookup: WHERE user_id + ORDER connected_at (status preferred in app).
CREATE INDEX IF NOT EXISTS idx_instagram_accounts_user_status_connected
  ON public.instagram_accounts (user_id, connection_status, connected_at DESC);

-- Campaign cap checks + admin counts: WHERE user_id AND status.
CREATE INDEX IF NOT EXISTS idx_campaigns_user_status
  ON public.campaigns (user_id, status);

-- Dashboard list: WHERE user_id ORDER BY created_at DESC LIMIT n.
CREATE INDEX IF NOT EXISTS idx_campaigns_user_created
  ON public.campaigns (user_id, created_at DESC);

-- Admin audit + overview: ORDER BY created_at DESC LIMIT n.
CREATE INDEX IF NOT EXISTS idx_payment_transactions_created
  ON public.payment_transactions (created_at DESC);

-- Admin stats: WHERE plan + status counts.
CREATE INDEX IF NOT EXISTS idx_subscriptions_plan_status
  ON public.subscriptions (plan, status);

-- Admin users page: ORDER BY created_at DESC LIMIT 100.
CREATE INDEX IF NOT EXISTS idx_users_created
  ON public.users (created_at DESC);

-- ============================================================
-- 2. RLS plan-cache fix (init.sql policies)
-- ============================================================

DROP POLICY IF EXISTS users_select_own ON public.users;
CREATE POLICY users_select_own ON public.users
  FOR SELECT USING (id = (select auth.uid()));

DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users
  FOR UPDATE USING (id = (select auth.uid()));

DROP POLICY IF EXISTS ig_select_own ON public.instagram_accounts;
CREATE POLICY ig_select_own ON public.instagram_accounts
  FOR SELECT USING (user_id = (select auth.uid()));

-- NOTE (security): ig_insert_own / ig_update_own / ig_delete_own and
-- campaigns_insert_own are INTENTIONALLY absent. Migration
-- 20260823000000_security_hardening.sql dropped them on purpose:
-- IG account writes are service-role only (OAuth callback, workers), and
-- campaign inserts go exclusively through the create_campaign_atomic RPC
-- (plan-cap enforcement). Do NOT re-create user-facing write policies here.

DROP POLICY IF EXISTS campaigns_select_own ON public.campaigns;
CREATE POLICY campaigns_select_own ON public.campaigns
  FOR SELECT USING (user_id = (select auth.uid()));

-- NOTE (security): campaigns_insert_own stays dropped (see note above) —
-- inserts are enforced through create_campaign_atomic.

DROP POLICY IF EXISTS campaigns_update_own ON public.campaigns;
CREATE POLICY campaigns_update_own ON public.campaigns
  FOR UPDATE USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS campaigns_delete_own ON public.campaigns;
CREATE POLICY campaigns_delete_own ON public.campaigns
  FOR DELETE USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS message_log_select_own ON public.message_log;
CREATE POLICY message_log_select_own ON public.message_log
  FOR SELECT USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS subscriptions_select_own ON public.subscriptions;
CREATE POLICY subscriptions_select_own ON public.subscriptions
  FOR SELECT USING (user_id = (select auth.uid()));

-- ============================================================
-- 3. RLS plan-cache fix (multi-provider payments policy)
-- ============================================================

DROP POLICY IF EXISTS "Users can view their own payment transactions"
  ON public.payment_transactions;
CREATE POLICY "Users can view their own payment transactions"
  ON public.payment_transactions
  FOR SELECT
  USING ((select auth.uid()) = user_id);
