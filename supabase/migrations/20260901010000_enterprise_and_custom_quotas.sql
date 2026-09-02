-- ============================================================
-- Migration: 20260901010000_enterprise_and_custom_quotas.sql
-- 1. Add custom quota & enterprise plan columns to subscriptions
-- 2. Update create_campaign_atomic RPC to respect custom & enterprise quotas
-- ============================================================

-- 1. Add custom quota columns to subscriptions
ALTER TABLE public.subscriptions 
  ADD COLUMN IF NOT EXISTS max_sends_per_month integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS max_campaigns integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS custom_plan_name text DEFAULT NULL;

-- 2. Update create_campaign_atomic to support enterprise plans & custom campaign limits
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
  -- 0. SECURITY: only allow acting on behalf of the calling user.
  IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'FORBIDDEN: p_user_id must match the authenticated user.';
  END IF;

  -- 0b. SECURITY: the Instagram account must belong to the caller.
  IF NOT EXISTS (
    SELECT 1 FROM public.instagram_accounts a
    WHERE a.id = p_ig_account_id AND a.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Instagram account does not belong to the caller.';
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

  -- 3. Determine max campaigns: custom DB override -> Pro/Enterprise -> Free (1)
  IF v_sub.max_campaigns IS NOT NULL AND v_sub.max_campaigns > 0 THEN
    v_max_campaigns := v_sub.max_campaigns;
  ELSIF v_sub.plan IN ('pro', 'enterprise') AND v_sub.status = 'active' THEN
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
