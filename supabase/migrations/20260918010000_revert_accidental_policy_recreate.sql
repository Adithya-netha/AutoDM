-- supabase/migrations/20260918010000_revert_accidental_policy_recreate.sql
-- REPAIR: the initial revision of 20260918000000_perf_indexes_and_rls.sql
-- accidentally re-created four RLS policies that
-- 20260823000000_security_hardening.sql had deliberately dropped:
--   - ig_insert_own / ig_update_own / ig_delete_own on instagram_accounts
--     (writes are service-role only: OAuth callback, workers)
--   - campaigns_insert_own on campaigns
--     (inserts go exclusively through create_campaign_atomic RPC so plan
--     caps cannot be bypassed by direct user INSERTs)
--
-- This migration restores the hardened state. It is idempotent:
-- on databases where the faulty revision never applied, every DROP is a
-- no-op NOTICE. The corrected 20260918000000 revision no longer contains
-- those CREATE POLICY blocks, so fresh deploys are unaffected.

DROP POLICY IF EXISTS ig_insert_own ON public.instagram_accounts;
DROP POLICY IF EXISTS ig_update_own ON public.instagram_accounts;
DROP POLICY IF EXISTS ig_delete_own ON public.instagram_accounts;
DROP POLICY IF EXISTS campaigns_insert_own ON public.campaigns;

-- Fail-closed verification: the migration aborts (rolling back with it)
-- if any of the four write policies still exist after the DROPs above.
DO $$
DECLARE
  v_leftover int;
BEGIN
  SELECT count(*) INTO v_leftover FROM pg_policies
  WHERE schemaname = 'public'
    AND ((tablename = 'instagram_accounts'
          AND policyname IN ('ig_insert_own', 'ig_update_own', 'ig_delete_own'))
      OR (tablename = 'campaigns'
          AND policyname = 'campaigns_insert_own'));
  IF v_leftover > 0 THEN
    RAISE EXCEPTION 'Security repair failed: % unexpected write policies remain', v_leftover;
  ELSE
    RAISE NOTICE 'Security repair verified: hardened policy state restored';
  END IF;
END $$;
