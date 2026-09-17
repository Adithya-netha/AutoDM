-- ============================================================
-- AutoDM Migration: 20260917010000_lock_down_system_settings.sql
-- M7: system_settings (hourly DM cap, cooldown window, API timeout)
-- was world-readable via "Allow public read access to system_settings".
-- Those values only tune abuse limits — no logged-out or user-side
-- code reads them (web uses the service-role client, the consumer
-- reads the Redis cache). Drop public reads; service_role keeps
-- full access. plan_configs stays public (landing pricing needs it).
-- ============================================================

DROP POLICY IF EXISTS "Allow public read access to system_settings"
  ON public.system_settings;
