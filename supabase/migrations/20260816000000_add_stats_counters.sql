ALTER TABLE campaigns ADD COLUMN dms_sent_count integer DEFAULT 0;
ALTER TABLE subscriptions ADD COLUMN dms_sent_this_month integer DEFAULT 0;

-- Bulk RPC to update multiple campaigns at once optimally
CREATE OR REPLACE FUNCTION bulk_update_campaign_stats(campaign_updates jsonb)
RETURNS void AS $$
DECLARE
  update_record jsonb;
BEGIN
  FOR update_record IN SELECT * FROM jsonb_array_elements(campaign_updates)
  LOOP
    UPDATE campaigns
    SET dms_sent_count = COALESCE(dms_sent_count, 0) + (update_record->>'increment')::int
    WHERE id = (update_record->>'id')::uuid;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Bulk RPC to update multiple subscriptions at once optimally
CREATE OR REPLACE FUNCTION bulk_update_subscription_stats(subscription_updates jsonb)
RETURNS void AS $$
DECLARE
  update_record jsonb;
BEGIN
  FOR update_record IN SELECT * FROM jsonb_array_elements(subscription_updates)
  LOOP
    UPDATE subscriptions
    SET dms_sent_this_month = COALESCE(dms_sent_this_month, 0) + (update_record->>'increment')::int
    WHERE user_id = (update_record->>'user_id')::uuid;
  END LOOP;
END;
$$ LANGUAGE plpgsql;
