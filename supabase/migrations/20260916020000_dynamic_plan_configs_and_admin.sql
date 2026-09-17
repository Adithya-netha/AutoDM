-- ============================================================
-- AutoDM Migration: 20260916020000_dynamic_plan_configs_and_admin.sql
-- 1. Create public.plan_configs (Free: 2/1005, Pro: 12/100005 @ 125, Max: ∞ @ 325)
-- 2. Create public.system_settings (Throttles & timeouts)
-- 3. Update subscriptions_plan_check to include 'max'
-- 4. Dynamic create_campaign_atomic supporting unlimited & dynamic caps
-- ============================================================

-- 1. Create table public.plan_configs
CREATE TABLE IF NOT EXISTS public.plan_configs (
  id text PRIMARY KEY,
  name text NOT NULL,
  max_campaigns integer DEFAULT NULL,        -- NULL indicates unlimited
  max_sends_per_month integer DEFAULT NULL,    -- NULL indicates unlimited
  price_inr numeric NOT NULL DEFAULT 0,
  price_usd numeric NOT NULL DEFAULT 0,
  discount_percent integer NOT NULL DEFAULT 20,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed initial plans
INSERT INTO public.plan_configs (id, name, max_campaigns, max_sends_per_month, price_inr, price_usd, discount_percent, features)
VALUES 
  (
    'free',
    'Free',
    2,
    1005,
    0,
    0,
    0,
    '["2 active campaigns", "1,005 combined DMs/month", "Official Meta API delivery", "Real-time delivery log"]'::jsonb
  ),
  (
    'pro',
    'Pro',
    12,
    100005,
    125,
    2,
    20,
    '["12 active campaigns", "100,005 combined DMs/month", "Priority < 1.5s Meta delivery", "Full logs + priority support"]'::jsonb
  ),
  (
    'max',
    'Max',
    NULL,
    NULL,
    325,
    5,
    20,
    '["Unlimited campaigns", "Unlimited combined DMs", "Ultra-priority < 1.0s delivery", "24/7 VIP support + conversion analytics"]'::jsonb
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  max_campaigns = EXCLUDED.max_campaigns,
  max_sends_per_month = EXCLUDED.max_sends_per_month,
  price_inr = EXCLUDED.price_inr,
  price_usd = EXCLUDED.price_usd,
  discount_percent = EXCLUDED.discount_percent,
  features = EXCLUDED.features,
  updated_at = now();

-- Enable RLS on plan_configs
ALTER TABLE public.plan_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to plan_configs" ON public.plan_configs;
CREATE POLICY "Allow public read access to plan_configs"
  ON public.plan_configs FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow service role full access to plan_configs" ON public.plan_configs;
CREATE POLICY "Allow service role full access to plan_configs"
  ON public.plan_configs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2. Create table public.system_settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed initial system settings
INSERT INTO public.system_settings (key, value, description)
VALUES
  ('throttle_account_per_hour', '600'::jsonb, 'Safe hourly limit for automated DMs per connected Instagram account'),
  ('commenter_window_seconds', '86400'::jsonb, 'Cooldown period in seconds before responding to duplicate comments from the same user'),
  ('graph_api_timeout_ms', '25000'::jsonb, 'HTTP timeout in milliseconds for outbound requests to Instagram Graph API')
ON CONFLICT (key) DO UPDATE SET
  description = EXCLUDED.description,
  updated_at = now();

-- Enable RLS on system_settings
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access to system_settings" ON public.system_settings;
CREATE POLICY "Allow public read access to system_settings"
  ON public.system_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow service role full access to system_settings" ON public.system_settings;
CREATE POLICY "Allow service role full access to system_settings"
  ON public.system_settings FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 3. Update subscriptions_plan_check constraint to permit 'max'
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_plan_check
  CHECK (plan IN ('free', 'pro', 'max', 'enterprise'));

-- 4. Update create_campaign_atomic stored procedure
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
  v_plan_max int;
  v_plan_key text;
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

  -- 3. Determine active plan key
  IF v_sub.status = 'active' AND v_sub.plan IS NOT NULL THEN
    v_plan_key := v_sub.plan;
  ELSE
    v_plan_key := 'free';
  END IF;

  -- 4. Check custom override on subscription first
  IF v_sub.max_campaigns IS NOT NULL AND v_sub.max_campaigns > 0 THEN
    v_max_campaigns := v_sub.max_campaigns;
  ELSE
    -- Fetch max_campaigns dynamically from plan_configs
    SELECT max_campaigns INTO v_plan_max
    FROM public.plan_configs
    WHERE id = v_plan_key;

    -- If found in plan_configs, use it (NULL means unlimited)
    IF FOUND THEN
      v_max_campaigns := v_plan_max;
    ELSIF v_plan_key IN ('pro', 'max', 'enterprise') THEN
      IF v_plan_key = 'pro' THEN
        v_max_campaigns := 12;
      ELSE
        v_max_campaigns := NULL;
      END IF;
    ELSE
      v_max_campaigns := 2;
    END IF;
  END IF;

  -- 5. Enforce campaign limit only if v_max_campaigns IS NOT NULL
  IF v_max_campaigns IS NOT NULL AND v_campaign_count >= v_max_campaigns THEN
    RAISE EXCEPTION 'PLAN_LIMIT_REACHED: Campaign limit reached (% max).', v_max_campaigns;
  END IF;

  -- 6. Insert new campaign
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
