-- Migration: 20260929000000_public_reply_toggle.sql
-- Description: Per-campaign toggle for public comment acknowledgements
-- ("Sent! Check your DM"). Defaults TRUE so every existing campaign keeps
-- the new behavior automatically. Threaded through create_campaign_atomic
-- as an optional trailing param (old callers unaffected).

-- 1. Add the toggle column (existing rows backfill to true)
ALTER TABLE public.campaigns
ADD COLUMN IF NOT EXISTS public_reply_enabled boolean NOT NULL DEFAULT true;

-- 2. Drop the previous 18-parameter overload of create_campaign_atomic
DROP FUNCTION IF EXISTS public.create_campaign_atomic(
  uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text, boolean, text
);

-- 3. Recreate as 19-parameter RPC with p_public_reply_enabled (default true)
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
  p_match_all_comments boolean DEFAULT false,
  p_trigger_type text DEFAULT 'post',
  p_public_reply_enabled boolean DEFAULT true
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
  v_clean_type text;
  v_resolved_post_id text;
  v_match_all boolean;
  v_existing_id uuid;
  v_existing_name text;
BEGIN
  -- 0. Security check
  IF auth.role() <> 'service_role' THEN
    IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
      RAISE EXCEPTION 'FORBIDDEN: p_user_id must match the authenticated user.';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.instagram_accounts a
      WHERE a.id = p_ig_account_id AND a.user_id = p_user_id
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN: Instagram account does not belong to the caller.';
    END IF;
  END IF;

  v_clean_name := trim(COALESCE(p_name, ''));
  v_match_all := COALESCE(p_match_all_comments, false);
  v_clean_type := lower(trim(COALESCE(p_trigger_type, 'post')));
  IF v_clean_type NOT IN ('post', 'story', 'all_stories', 'story_mention') THEN
    v_clean_type := 'post';
  END IF;

  IF v_clean_name = '' THEN
    RAISE EXCEPTION 'Campaign name cannot be empty.';
  END IF;

  IF length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Campaign name must be at least 2 characters.';
  END IF;

  IF length(v_clean_name) > 50 THEN
    RAISE EXCEPTION 'Campaign name cannot exceed 50 characters.';
  END IF;

  -- 1. Check for duplicate campaign name for this user (case-insensitive)
  SELECT id INTO v_existing_id
  FROM public.campaigns
  WHERE user_id = p_user_id AND lower(name) = lower(v_clean_name)
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RAISE EXCEPTION 'DUPLICATE_CAMPAIGN_NAME: You already have an automation named "%". Please choose a different name.', v_clean_name;
  END IF;

  -- Resolve keyword and trigger_post_id based on trigger_type
  IF v_clean_type = 'all_stories' THEN
    v_resolved_post_id := 'ALL_STORIES';
  ELSIF v_clean_type = 'story_mention' THEN
    v_resolved_post_id := 'STORY_MENTION';
  ELSE
    v_resolved_post_id := trim(COALESCE(p_trigger_post_id, ''));
  END IF;

  IF v_match_all OR v_clean_type = 'story_mention' THEN
    v_clean_keyword := 'ALL';
  ELSE
    v_clean_keyword := trim(COALESCE(p_trigger_keyword, ''));
    IF v_clean_keyword = '' THEN
      v_clean_keyword := 'LINK';
    END IF;
  END IF;

  -- 2. Prevent duplicate automations
  IF v_clean_type = 'all_stories' THEN
    IF v_match_all THEN
      SELECT id, name INTO v_existing_id, v_existing_name
      FROM public.campaigns
      WHERE user_id = p_user_id AND trigger_post_id = 'ALL_STORIES' AND match_all_comments = true
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        RAISE EXCEPTION 'DUPLICATE_STORY_CATCHALL: You already have an active catch-all Story automation ("%"). Please edit or pause it first.', v_existing_name;
      END IF;
    ELSE
      SELECT id, name INTO v_existing_id, v_existing_name
      FROM public.campaigns
      WHERE user_id = p_user_id AND trigger_post_id = 'ALL_STORIES' AND upper(trigger_keyword) = upper(v_clean_keyword)
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        RAISE EXCEPTION 'DUPLICATE_STORY_KEYWORD: You already have an automation ("%") for keyword "%" on All Stories.', v_existing_name, v_clean_keyword;
      END IF;
    END IF;
  ELSIF v_clean_type = 'story_mention' THEN
    SELECT id, name INTO v_existing_id, v_existing_name
    FROM public.campaigns
    WHERE user_id = p_user_id AND trigger_type = 'story_mention'
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      RAISE EXCEPTION 'DUPLICATE_STORY_MENTION: You already have a Story Mention automation ("%"). Each account can have one Story Mention automation.', v_existing_name;
    END IF;
  ELSE
    -- Specific post or reel or single story
    SELECT id, name INTO v_existing_id, v_existing_name
    FROM public.campaigns
    WHERE user_id = p_user_id AND trigger_post_id = v_resolved_post_id
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      RAISE EXCEPTION 'POST_ALREADY_AUTOMATED: This post already has an automation ("%"). Each post can only have one automation.', v_existing_name;
    END IF;
  END IF;

  -- 3. Check active campaign limit under user's plan using shared helper
  v_max_campaigns := public.effective_max_campaigns(p_user_id);

  IF v_max_campaigns IS NOT NULL THEN
    SELECT count(*) INTO v_campaign_count
    FROM public.campaigns
    WHERE user_id = p_user_id;

    IF v_campaign_count >= v_max_campaigns THEN
      RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Campaign limit reached (% max).', v_max_campaigns;
    END IF;
  END IF;

  -- 4. Insert new campaign
  INSERT INTO public.campaigns (
    user_id,
    ig_account_id,
    name,
    trigger_type,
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
    public_reply_enabled,
    status
  ) VALUES (
    p_user_id,
    p_ig_account_id,
    v_clean_name,
    v_clean_type,
    v_resolved_post_id,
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
    COALESCE(p_public_reply_enabled, true),
    'active'
  ) RETURNING id INTO v_new_id;

  RETURN v_new_id;
END;
$$;

-- 4. Lock down execution permissions (19-parameter signature)
REVOKE ALL ON FUNCTION public.create_campaign_atomic(
  uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text, boolean, text, boolean
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(
  uuid, uuid, text, text, text, text, text, text, text, boolean, text, boolean, text, boolean, text, text, boolean, text, boolean
) TO authenticated, service_role;
