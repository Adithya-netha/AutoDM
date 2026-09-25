-- Migration: 20260926000000_match_all_comments.sql
-- Description: Add match_all_comments boolean to campaigns and update create_campaign_atomic RPC

-- 1. Add match_all_comments column with default false
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS match_all_comments boolean NOT NULL DEFAULT false;

-- 1b. Enforce strictly 1 automation per post per user
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'campaigns_user_post_unique'
  ) THEN
    ALTER TABLE public.campaigns
    ADD CONSTRAINT campaigns_user_post_unique UNIQUE (user_id, trigger_post_id);
  END IF;
END $$;

-- 2. Drop previous 16-parameter overload so Postgres / PostgREST doesn't suffer function ambiguity
DROP FUNCTION IF EXISTS public.create_campaign_atomic(
  uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text
);

-- 3. Update create_campaign_atomic RPC to accept p_match_all_comments and enforce 1 automation per post
CREATE OR REPLACE FUNCTION public.create_campaign_atomic(
  p_user_id uuid,
  p_ig_account_id uuid,
  p_name text,
  p_trigger_post_id text,
  p_trigger_post_permalink text DEFAULT NULL,
  p_trigger_post_thumbnail_url text DEFAULT NULL,
  p_trigger_keyword text DEFAULT 'LINK',
  p_reply_message text DEFAULT '',
  p_reply_link text DEFAULT NULL,
  p_follow_gate_enabled boolean DEFAULT false,
  p_follow_gate_message text DEFAULT NULL,
  p_lead_capture_enabled boolean DEFAULT false,
  p_lead_capture_field text DEFAULT 'email',
  p_lead_ask_name boolean DEFAULT false,
  p_lead_prompt_message text DEFAULT NULL,
  p_lead_success_message text DEFAULT NULL,
  p_match_all_comments boolean DEFAULT false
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
  v_clean_name text;
  v_clean_keyword text;
  v_match_all boolean;
BEGIN
  v_clean_name := trim(COALESCE(p_name, ''));
  v_match_all := COALESCE(p_match_all_comments, false);

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'INVALID_NAME: Campaign name is required.';
  END IF;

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

  -- 1. Check duplicate campaign name for this user (case-insensitive)
  IF EXISTS (
    SELECT 1 FROM public.campaigns
    WHERE user_id = p_user_id AND lower(trim(name)) = lower(v_clean_name)
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_CAMPAIGN_NAME: You already have a campaign named "%". Please choose a unique name.', v_clean_name;
  END IF;

  -- 1b. Strictly prevent multiple automations on the same post.
  -- Creators must delete an existing automation on a post before creating a new one on it.
  IF EXISTS (
    SELECT 1 FROM public.campaigns
    WHERE user_id = p_user_id AND trigger_post_id = p_trigger_post_id
  ) THEN
    RAISE EXCEPTION 'POST_ALREADY_AUTOMATED: This post already has an automation. Please delete the existing automation on this post before creating a new one.';
  END IF;

  -- 2. Resolve campaign limit from the shared helper
  v_max_campaigns := public.effective_max_campaigns(p_user_id);

  IF v_max_campaigns IS NOT NULL THEN
    SELECT count(*) INTO v_campaign_count
    FROM public.campaigns
    WHERE user_id = p_user_id;

    IF v_campaign_count >= v_max_campaigns THEN
      RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Campaign limit reached (% max).', v_max_campaigns;
    END IF;
  END IF;

  -- Resolve keyword: if match_all_comments is true, consistently normalize to 'ALL'
  IF v_match_all THEN
    v_clean_keyword := 'ALL';
  ELSE
    v_clean_keyword := trim(COALESCE(p_trigger_keyword, ''));
    IF v_clean_keyword = '' THEN
      v_clean_keyword := 'LINK';
    END IF;
  END IF;

  -- 3. Insert new campaign with name, follow gate, lead collection settings, and match_all_comments
  INSERT INTO public.campaigns (
    user_id,
    ig_account_id,
    name,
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
    match_all_comments,
    status
  ) VALUES (
    p_user_id,
    p_ig_account_id,
    v_clean_name,
    p_trigger_post_id,
    p_trigger_post_permalink,
    p_trigger_post_thumbnail_url,
    v_clean_keyword,
    p_reply_message,
    p_reply_link,
    COALESCE(p_follow_gate_enabled, false),
    COALESCE(p_follow_gate_message, 'Hey! 👋 You must follow our account to unlock this exclusive resource. Tap Follow on our profile, then tap "I Followed! 🔓" below!'),
    COALESCE(p_lead_capture_enabled, false),
    COALESCE(p_lead_capture_field, 'email'),
    COALESCE(p_lead_ask_name, false),
    COALESCE(p_lead_prompt_message, 'Awesome! Where should we send your free download? 📥 Reply with your best email address below 👇'),
    COALESCE(p_lead_success_message, 'Perfect, we received your info! 🎉 Here is your direct link 👇'),
    v_match_all,
    'active'
  ) RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

-- 4. Lock down execution permissions
REVOKE ALL ON FUNCTION public.create_campaign_atomic(
  uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text, boolean
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(
  uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text, boolean
) TO authenticated, service_role;

