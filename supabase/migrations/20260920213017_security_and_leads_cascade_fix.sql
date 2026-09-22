-- ============================================================
-- AutoDM Migration: 20260924000000_security_and_leads_cascade_fix.sql
-- Description:
--   1. Revoke public/anon execute on create_campaign_atomic (security hardening)
--   2. Add missing DELETE policy on public.leads for authenticated users
--   3. Prevent lead loss on campaign deletion:
--      - Add permanent campaign_name column to public.leads
--      - Make campaign_id nullable with ON DELETE SET NULL
--   4. Add performance index on public.leads(ig_account_id)
-- ============================================================

-- 1. Revoke public/anon execute access
REVOKE ALL ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text) TO authenticated, service_role;

-- 2. Add missing DELETE policy on public.leads
DROP POLICY IF EXISTS "Users can delete own leads" ON public.leads;
CREATE POLICY "Users can delete own leads" ON public.leads
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- 3. Prevent data loss on campaign deletion
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS campaign_name text;

UPDATE public.leads l
SET campaign_name = c.name
FROM public.campaigns c
WHERE l.campaign_id = c.id
  AND l.campaign_name IS NULL;

ALTER TABLE public.leads
  ALTER COLUMN campaign_id DROP NOT NULL;

ALTER TABLE public.leads
  DROP CONSTRAINT IF EXISTS leads_campaign_id_fkey;

ALTER TABLE public.leads
  ADD CONSTRAINT leads_campaign_id_fkey
  FOREIGN KEY (campaign_id)
  REFERENCES public.campaigns (id)
  ON DELETE SET NULL;

-- 4. Performance index covering leads_ig_account_id_fkey
CREATE INDEX IF NOT EXISTS leads_ig_account_id_idx ON public.leads (ig_account_id);

-- 5. Performance index covering interaction_sessions recipient lookups
CREATE INDEX IF NOT EXISTS interaction_sessions_recipient_idx ON public.interaction_sessions (recipient_ig_scoped_id);
