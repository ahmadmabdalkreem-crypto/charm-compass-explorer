ALTER TABLE public.orders ADD COLUMN redirect_path text, ADD COLUMN guest_token_hash text;
ALTER TABLE public.orders ADD CONSTRAINT orders_redirect_path_allowed CHECK (redirect_path IS NULL OR redirect_path IN ('/', '/products', '/cart', '/checkout'));
COMMENT ON COLUMN public.orders.guest_token_hash IS 'SHA-256 capability hash for guest status checks; never return this field to shoppers.';