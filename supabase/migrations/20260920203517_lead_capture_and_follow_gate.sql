-- ============================================================
-- AutoDM Migration: 20260922000000_lead_capture_and_follow_gate.sql
-- Description:
--   1. Clean up legacy unused dodo columns from public.subscriptions
--   2. Security hardening: lock search_path on bulk stats RPCs and revoke
--      direct execute on trigger functions from public/anon/authenticated
--   3. Create public.leads table (contacts captured via Instagram DM)
--   4. Create public.interaction_sessions table (conversational state machine)
--   5. Add follow gate & lead capture columns to public.campaigns
--   6. Create bulk_update_campaign_leads RPC for batched Redis synchronization
--   7. Update create_campaign_atomic RPC to accept new campaign fields
-- ============================================================

-- ------------------------------------------------------------
-- 1. Clean up legacy unused columns
-- ------------------------------------------------------------
ALTER TABLE public.subscriptions
  DROP COLUMN IF EXISTS dodo_customer_id,
  DROP COLUMN IF EXISTS dodo_subscription_id;

-- ------------------------------------------------------------
-- 2. Security hardening on existing functions
-- ------------------------------------------------------------
-- Fix role mutable search_path on stats functions
CREATE OR REPLACE FUNCTION public.bulk_update_campaign_stats(campaign_updates jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  update_record jsonb;
BEGIN
  FOR update_record IN SELECT * FROM jsonb_array_elements(campaign_updates)
  LOOP
    UPDATE public.campaigns
    SET dms_sent_count = COALESCE(dms_sent_count, 0) + (update_record->>'increment')::int
    WHERE id = (update_record->>'id')::uuid;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.bulk_update_subscription_stats(subscription_updates jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  update_record jsonb;
BEGIN
  FOR update_record IN SELECT * FROM jsonb_array_elements(subscription_updates)
  LOOP
    UPDATE public.subscriptions
    SET dms_sent_this_month = COALESCE(dms_sent_this_month, 0) + (update_record->>'increment')::int
    WHERE user_id = (update_record->>'user_id')::uuid;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_update_campaign_stats(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulk_update_campaign_stats(jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.bulk_update_subscription_stats(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulk_update_subscription_stats(jsonb) TO service_role;

-- Revoke direct RPC execution on trigger functions
REVOKE ALL ON FUNCTION public.enforce_campaign_active_cap() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_campaign_active_cap() TO service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

-- ------------------------------------------------------------
-- 3. Create public.leads table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                   uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  campaign_id               uuid NOT NULL REFERENCES public.campaigns (id) ON DELETE CASCADE,
  ig_account_id             uuid NOT NULL REFERENCES public.instagram_accounts (id) ON DELETE CASCADE,
  recipient_ig_scoped_id     text NOT NULL,
  ig_username               text,
  email                     text,
  phone                     text,
  first_name                text,
  status                    text NOT NULL DEFAULT 'verified'
    CHECK (status IN ('captured', 'verified', 'bounced')),
  metadata                  jsonb DEFAULT '{}'::jsonb,
  captured_at               timestamptz NOT NULL DEFAULT now(),
  created_at                timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS leads_user_id_captured_idx ON public.leads (user_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS leads_campaign_id_idx ON public.leads (campaign_id);
CREATE INDEX IF NOT EXISTS leads_recipient_idx ON public.leads (recipient_ig_scoped_id);
CREATE UNIQUE INDEX IF NOT EXISTS leads_campaign_recipient_uniq ON public.leads (campaign_id, recipient_ig_scoped_id);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own leads" ON public.leads;
CREATE POLICY "Users can view own leads" ON public.leads
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ------------------------------------------------------------
-- 4. Create public.interaction_sessions table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.interaction_sessions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id               uuid NOT NULL REFERENCES public.campaigns (id) ON DELETE CASCADE,
  user_id                   uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  recipient_ig_scoped_id     text NOT NULL,
  session_type              text NOT NULL CHECK (session_type IN ('follow_gate', 'lead_capture', 'combined')),
  current_step              text NOT NULL CHECK (current_step IN ('follow_gate_pending', 'lead_name_pending', 'lead_email_pending', 'lead_phone_pending', 'completed', 'expired')),
  retry_count               int NOT NULL DEFAULT 0,
  collected_data            jsonb NOT NULL DEFAULT '{}'::jsonb,
  expires_at                timestamptz NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, recipient_ig_scoped_id)
);

CREATE INDEX IF NOT EXISTS interaction_sessions_user_idx ON public.interaction_sessions (user_id);
CREATE INDEX IF NOT EXISTS interaction_sessions_expires_idx ON public.interaction_sessions (expires_at);

ALTER TABLE public.interaction_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own sessions" ON public.interaction_sessions;
CREATE POLICY "Users can view own sessions" ON public.interaction_sessions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ------------------------------------------------------------
-- 5. Add columns to public.campaigns
-- ------------------------------------------------------------
ALTER TABLE public.campaigns
  ADD COLUMN IF NOT EXISTS follow_gate_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS follow_gate_message text DEFAULT 'Hey! 👋 You must follow our account to unlock this exclusive resource. Tap Follow on our profile, then tap "I Followed! 🔓" below!',
  ADD COLUMN IF NOT EXISTS lead_capture_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lead_capture_field text NOT NULL DEFAULT 'email' CHECK (lead_capture_field IN ('email', 'phone', 'both')),
  ADD COLUMN IF NOT EXISTS lead_ask_name boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lead_prompt_message text DEFAULT 'Awesome! Where should we send your free download? 📥 Reply with your best email address below 👇',
  ADD COLUMN IF NOT EXISTS lead_success_message text DEFAULT 'Perfect, we received your info! 🎉 Here is your direct link 👇',
  ADD COLUMN IF NOT EXISTS leads_count int NOT NULL DEFAULT 0;

-- ------------------------------------------------------------
-- 6. Create bulk_update_campaign_leads RPC
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bulk_update_campaign_leads(campaign_updates jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  update_record jsonb;
BEGIN
  FOR update_record IN SELECT * FROM jsonb_array_elements(campaign_updates)
  LOOP
    UPDATE public.campaigns
    SET leads_count = COALESCE(leads_count, 0) + (update_record->>'increment')::int
    WHERE id = (update_record->>'id')::uuid;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.bulk_update_campaign_leads(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bulk_update_campaign_leads(jsonb) TO service_role;

-- ------------------------------------------------------------
-- 7. Update create_campaign_atomic RPC
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_campaign_atomic(
  p_user_id uuid,
  p_ig_account_id uuid,
  p_trigger_post_id text,
  p_trigger_post_permalink text,
  p_trigger_post_thumbnail_url text,
  p_trigger_keyword text,
  p_reply_message text,
  p_reply_link text,
  p_follow_gate_enabled boolean DEFAULT false,
  p_follow_gate_message text DEFAULT NULL,
  p_lead_capture_enabled boolean DEFAULT false,
  p_lead_capture_field text DEFAULT 'email',
  p_lead_ask_name boolean DEFAULT false,
  p_lead_prompt_message text DEFAULT NULL,
  p_lead_success_message text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_campaign_count int;
  v_new_id uuid;
  v_max_campaigns int;
BEGIN
  -- 0. SECURITY: Only allow caller to act on behalf of themselves, unless called by service_role
  IF auth.role() <> 'service_role' THEN
    IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
      RAISE EXCEPTION 'FORBIDDEN: p_user_id must match the authenticated user.';
    END IF;

    -- 0b. SECURITY: Verify Instagram account belongs to the caller
    IF NOT EXISTS (
      SELECT 1 FROM public.instagram_accounts a
      WHERE a.id = p_ig_account_id AND a.user_id = p_user_id
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN: Instagram account does not belong to the caller.';
    END IF;
  END IF;

  -- 1. Resolve campaign limit from the shared helper
  v_max_campaigns := public.effective_max_campaigns(p_user_id);

  IF v_max_campaigns IS NOT NULL THEN
    SELECT count(*) INTO v_campaign_count
    FROM public.campaigns
    WHERE user_id = p_user_id;

    IF v_campaign_count >= v_max_campaigns THEN
      RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Campaign limit reached (% max).', v_max_campaigns;
    END IF;
  END IF;

  -- 2. Insert new campaign with follow gate & lead collection settings
  INSERT INTO public.campaigns (
    user_id,
    ig_account_id,
    trigger_post_id,
    trigger_post_permalink,
    trigger_post_thumbnail_url,
    trigger_keyword,
    reply_message,
    reply_link,
    follow_gate_enabled,
    follow_gate_message,
    lead_capture_enabled,
    lead_capture_field,
    lead_ask_name,
    lead_prompt_message,
    lead_success_message,
    status
  ) VALUES (
    p_user_id,
    p_ig_account_id,
    p_trigger_post_id,
    p_trigger_post_permalink,
    p_trigger_post_thumbnail_url,
    p_trigger_keyword,
    p_reply_message,
    p_reply_link,
    COALESCE(p_follow_gate_enabled, false),
    COALESCE(p_follow_gate_message, 'Hey! 👋 You must follow our account to unlock this exclusive resource. Tap Follow on our profile, then tap "I Followed! 🔓" below!'),
    COALESCE(p_lead_capture_enabled, false),
    COALESCE(p_lead_capture_field, 'email'),
    COALESCE(p_lead_ask_name, false),
    COALESCE(p_lead_prompt_message, 'Awesome! Where should we send your free download? 📥 Reply with your best email address below 👇'),
    COALESCE(p_lead_success_message, 'Perfect, we received your info! 🎉 Here is your direct link 👇'),
    'active'
  ) RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text) TO service_role;
