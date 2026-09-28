-- ============================================================
-- AutoDM Migration: 20260928010000_add_plan_branding_config.sql
-- Description:
--   1. Add has_branding and branding_text columns to public.plan_configs
--   2. Configure defaults: Free & Pro have branding, Max is white-label
-- ============================================================

-- 1. Add has_branding and branding_text columns
ALTER TABLE public.plan_configs
  ADD COLUMN IF NOT EXISTS has_branding boolean NOT NULL DEFAULT true;

ALTER TABLE public.plan_configs
  ADD COLUMN IF NOT EXISTS branding_text text DEFAULT '⚡ Sent via Drop Autopilot';

-- 2. Seed initial values for existing plans
UPDATE public.plan_configs
  SET has_branding = true,
      branding_text = '⚡ Sent via Drop Autopilot'
  WHERE id IN ('free', 'pro');

UPDATE public.plan_configs
  SET has_branding = false,
      branding_text = ''
  WHERE id = 'max';
