-- Drop the ig_page_id column as we are moving to the Instagram API with Instagram Login
-- which does not require a Facebook Page connection.
ALTER TABLE public.instagram_accounts DROP COLUMN IF EXISTS ig_page_id;
