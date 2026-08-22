-- ============================================================
-- Migration: 20260822000000_set_based_stats_rpc.sql
-- Replaces the row-by-row PL/pgSQL FOR LOOP implementations of the
-- bulk stats RPCs with single set-based UPDATE ... FROM statements.
--
-- Why: set-based batch updates are 5-10x faster than procedural loops
-- under high sync volume (hundreds of campaigns per flush), acquire
-- row locks once per statement, and generate far less WAL overhead.
-- ============================================================

CREATE OR REPLACE FUNCTION public.bulk_update_campaign_stats(campaign_updates jsonb)
RETURNS void AS $$
BEGIN
  UPDATE public.campaigns c
  SET dms_sent_count = COALESCE(c.dms_sent_count, 0) + u.increment,
      updated_at     = now()
  FROM jsonb_to_recordset(campaign_updates) AS u(id uuid, increment int)
  WHERE c.id = u.id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.bulk_update_subscription_stats(subscription_updates jsonb)
RETURNS void AS $$
BEGIN
  UPDATE public.subscriptions s
  SET dms_sent_this_month = COALESCE(s.dms_sent_this_month, 0) + u.increment,
      updated_at          = now()
  FROM jsonb_to_recordset(subscription_updates) AS u(user_id uuid, increment int)
  WHERE s.user_id = u.user_id;
END;
$$ LANGUAGE plpgsql;
