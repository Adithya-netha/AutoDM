-- ============================================================
-- AutoDM Migration: 20260917000000_enforce_active_campaign_cap.sql
-- M2: Direct RLS UPDATEs (anon key is public) could flip paused
-- campaigns to active, bypassing the plan-cap check that only lived
-- in the server action. Enforce the cap in Postgres itself.
--
-- 1. public.effective_max_campaigns(uuid): single source of truth for
--    a user's campaign cap (subscription override > plan_configs >
--    static fallback, NULL = unlimited). Logic moved verbatim out of
--    create_campaign_atomic so both stay in sync.
-- 2. create_campaign_atomic now calls the helper (behavior unchanged).
-- 3. trg_enforce_campaign_active_cap: BEFORE INSERT OR UPDATE trigger
--    blocking transitions into 'active' once the active cap is reached.
--    The helper's NULL (unlimited) skips enforcement. The extra check
--    can never block RPC-allowed inserts (RPC counts ALL campaigns,
--    which is stricter than the trigger's active-only count).
-- ============================================================

-- 1. Shared cap resolver (SECURITY DEFINER so RLS never hides rows).
CREATE OR REPLACE FUNCTION public.effective_max_campaigns(p_user_id uuid)
RETURNS int
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub record;
  v_plan_max int;
  v_plan_key text;
BEGIN
  SELECT plan, status, max_campaigns INTO v_sub
  FROM public.subscriptions
  WHERE user_id = p_user_id;

  IF v_sub.status = 'active' AND v_sub.plan IS NOT NULL THEN
    v_plan_key := v_sub.plan;
  ELSE
    v_plan_key := 'free';
  END IF;

  IF v_sub.max_campaigns IS NOT NULL AND v_sub.max_campaigns > 0 THEN
    RETURN v_sub.max_campaigns;
  END IF;

  SELECT max_campaigns INTO v_plan_max
  FROM public.plan_configs
  WHERE id = v_plan_key;

  IF FOUND THEN
    RETURN v_plan_max;
  ELSIF v_plan_key IN ('pro', 'max', 'enterprise') THEN
    IF v_plan_key = 'pro' THEN
      RETURN 12;
    ELSE
      RETURN NULL;
    END IF;
  ELSE
    RETURN 2;
  END IF;
END;
$$;

-- Helper is internal machinery: triggers + RPCs run it as definer.
REVOKE ALL ON FUNCTION public.effective_max_campaigns(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.effective_max_campaigns(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.effective_max_campaigns(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.effective_max_campaigns(uuid) TO service_role;

-- 2. create_campaign_atomic (identical behavior, cap via helper).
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

  -- 3. Resolve cap from the shared helper (override > plan_configs > fallback)
  v_max_campaigns := public.effective_max_campaigns(p_user_id);

  -- 4. Enforce campaign limit only if v_max_campaigns IS NOT NULL
  IF v_max_campaigns IS NOT NULL AND v_campaign_count >= v_max_campaigns THEN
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

-- Lock down execution permissions (unchanged from prior migration)
REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_campaign_atomic(uuid, uuid, text, text, text, text, text, text) TO service_role;

-- 3. Active-cap trigger: blocks paused->active (or inserted-as-active)
-- transitions once the user's active count reaches their cap.
CREATE OR REPLACE FUNCTION public.enforce_campaign_active_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max int;
  v_active int;
BEGIN
  IF NEW.status = 'active'
    AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'active') THEN
    v_max := public.effective_max_campaigns(NEW.user_id);
    IF v_max IS NOT NULL THEN
      SELECT count(*) INTO v_active
      FROM public.campaigns
      WHERE user_id = NEW.user_id
        AND status = 'active'
        AND id <> NEW.id;
      IF v_active >= v_max THEN
        RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Campaign limit reached (% max).', v_max;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_campaign_active_cap ON public.campaigns;
CREATE TRIGGER trg_enforce_campaign_active_cap
  BEFORE INSERT OR UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_campaign_active_cap();
