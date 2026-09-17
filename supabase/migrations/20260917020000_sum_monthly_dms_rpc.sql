-- ============================================================
-- AutoDM Migration: 20260917020000_sum_monthly_dms_rpc.sql
-- Opt-1: getAdminDashboardStats loaded EVERY subscription row into
-- Node just to sum dms_sent_this_month (OOM at scale). Aggregate in
-- Postgres instead; service_role only (admin dashboard uses the
-- service client, same as the bulk_update_* stats RPCs).
-- ============================================================

CREATE OR REPLACE FUNCTION public.sum_monthly_dms()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(dms_sent_this_month), 0)::bigint
  FROM public.subscriptions;
$$;

REVOKE ALL ON FUNCTION public.sum_monthly_dms() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sum_monthly_dms() FROM anon;
REVOKE ALL ON FUNCTION public.sum_monthly_dms() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.sum_monthly_dms() TO service_role;
