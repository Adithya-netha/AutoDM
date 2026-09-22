-- ============================================================
-- AutoDM Migration: 20260919000000_whosedm_match_pricing.sql
-- Phase 0: aggressive WhoseDM-match pricing.
-- Free = unlimited (same 6 bullets as WhoseDM Free).
-- Pro = all Pro features @ ₹99 / $5.
-- Max = Pro + 10 accounts angle @ ₹199 / $9 (name kept as Max).
-- NULL = unlimited (respected by effective_max_campaigns trigger
-- and queue-consumer quota bypass). No schema change.
-- ============================================================

UPDATE public.plan_configs
SET
  name = 'Free',
  max_campaigns = NULL,
  max_sends_per_month = NULL,
  price_inr = 0,
  price_usd = 0,
  discount_percent = 0,
  features = '["Unlimited DM Automation", "Unlimited Contacts", "Unlimited Auto Reply", "Story Reply", "Instant DM", "Comment to DM"]'::jsonb,
  is_active = true,
  updated_at = now()
WHERE id = 'free';

UPDATE public.plan_configs
SET
  name = 'Pro',
  max_campaigns = NULL,
  max_sends_per_month = NULL,
  price_inr = 99,
  price_usd = 5,
  discount_percent = 20,
  features = '["Everything in Free", "Follow Before DM", "Delay Message", "Collect Email", "Lead Generation", "Rule-based AI Replies", "Re-engage", "Rewind", "Priority Support"]'::jsonb,
  is_active = true,
  updated_at = now()
WHERE id = 'pro';

UPDATE public.plan_configs
SET
  name = 'Max',
  max_campaigns = NULL,
  max_sends_per_month = NULL,
  price_inr = 199,
  price_usd = 9,
  discount_percent = 20,
  features = '["Everything in Pro", "Up to 10 Instagram accounts", "White-label (no branding)", "Priority delivery queue", "Full analytics + CSV export"]'::jsonb,
  is_active = true,
  updated_at = now()
WHERE id = 'max';

-- Insert rows when seeding a fresh DB that lacks them.
INSERT INTO public.plan_configs (id, name, max_campaigns, max_sends_per_month, price_inr, price_usd, discount_percent, features, is_active)
VALUES
  ('free', 'Free', NULL, NULL, 0, 0, 0, '["Unlimited DM Automation", "Unlimited Contacts", "Unlimited Auto Reply", "Story Reply", "Instant DM", "Comment to DM"]'::jsonb, true),
  ('pro', 'Pro', NULL, NULL, 99, 5, 20, '["Everything in Free", "Follow Before DM", "Delay Message", "Collect Email", "Lead Generation", "Rule-based AI Replies", "Re-engage", "Rewind", "Priority Support"]'::jsonb, true),
  ('max', 'Max', NULL, NULL, 199, 9, 20, '["Everything in Pro", "Up to 10 Instagram accounts", "White-label (no branding)", "Priority delivery queue", "Full analytics + CSV export"]'::jsonb, true)
ON CONFLICT (id) DO NOTHING;
