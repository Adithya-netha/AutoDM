-- ============================================================
-- Migration: 20260905000000_production_fixes.sql
-- Fixes:
--   1. Widen webhook_events.source CHECK to include 'cashfree'
--   2. Widen subscriptions.plan CHECK to include 'enterprise'
--   3. Add UNIQUE constraints to payment_transactions (provider, payment_id) and (provider, order_id)
--   4. Re-lock create_campaign_atomic permissions (REVOKE PUBLIC/anon, GRANT authenticated/service_role)
--   5. Allow service_role bypass on auth.uid() check in create_campaign_atomic
--   6. Align Enterprise campaign cap with plans.ts (5000 max campaigns)
-- ============================================================

-- 1. Fix webhook_events.source CHECK constraint to permit 'cashfree'
ALTER TABLE public.webhook_events
  DROP CONSTRAINT IF EXISTS webhook_events_source_check;

ALTER TABLE public.webhook_events
  ADD CONSTRAINT webhook_events_source_check
  CHECK (source IN ('meta', 'dodo', 'cashfree'));

-- 2. Fix subscriptions.plan CHECK constraint to permit 'enterprise'
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_plan_check
  CHECK (plan IN ('free', 'pro', 'enterprise'));

-- 3. Add idempotency uniqueness to payment_transactions
ALTER TABLE public.payment_transactions
  DROP CONSTRAINT IF EXISTS payment_transactions_provider_payment_id_key,
  DROP CONSTRAINT IF EXISTS payment_transactions_provider_order_id_key;

ALTER TABLE public.payment_transactions
  ADD CONSTRAINT payment_transactions_provider_payment_id_key
  UNIQUE (provider, payment_id);

ALTER TABLE public.payment_transactions
  ADD CONSTRAINT payment_transactions_provider_order_id_key
  UNIQUE (provider, order_id);

-- 4 & 5 & 6. Secure and fix create_campaign_atomic RPC
CREATE OR REPLACE FUNCTION public.create_campaign_atomic(
  p_user_id uuid,
  p_ig_account_id uuid,
  p_trigger_post_id text,
  p_trigger_post_permalink text,
  p_trigger_post_thumbnail_url text,
  p_trigger_keyword text,
  p_reply_message text,
  p_reply_link text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub record;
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

  -- 1. Lock subscription row to prevent concurrent race condition (TOCTOU)
  SELECT plan, status, max_campaigns INTO v_sub
  FROM public.subscriptions
  WHERE user_id = p_user_id
  FOR UPDATE;

  -- 2. Count current campaigns
  SELECT count(*) INTO v_campaign_count
  FROM public.campaigns
  WHERE user_id = p_user_id;

  -- 3. Determine max campaigns: custom DB override -> Enterprise (5000) -> Pro (1000) -> Free (1)
  IF v_sub.max_campaigns IS NOT NULL AND v_sub.max_campaigns > 0 THEN
    v_max_campaigns := v_sub.max_campaigns;
  ELSIF v_sub.plan = 'enterprise' AND v_sub.status = 'active' THEN
    v_max_campaigns := 5000;
  ELSIF v_sub.plan = 'pro' AND v_sub.status = 'active' THEN
    v_max_campaigns := 1000;
  ELSE
    v_max_campaigns := 1;
  END IF;

  -- 4. Enforce campaign limit
  IF v_campaign_count >= v_max_campaigns THEN
    RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Campaign limit reached (% max).', v_max_campaigns;
  END IF;

  -- 5. Insert new campaign
  INSERT INTO public.campaigns (
    user_id,
    ig_account_id,
    trigger_post_id,
    trigger_post_permalink,
    trigger_post_thumbnail_url,
    trigger_keyword,
    reply_message,
    reply_link,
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
    'active'
  ) RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

-- Lock down execution permissions
REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) TO service_role;
