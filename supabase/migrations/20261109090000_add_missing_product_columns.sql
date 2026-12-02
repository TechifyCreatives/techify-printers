-- Adds the product columns the admin Products form writes but the
-- techify-store Supabase project was missing after the account move.
-- Applied to production on 2026-11-09. Safe to re-run (IF NOT EXISTS).

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS model_name text,
ADD COLUMN IF NOT EXISTS color text,
ADD COLUMN IF NOT EXISTS warranty_info text,
ADD COLUMN IF NOT EXISTS key_features text[],
ADD COLUMN IF NOT EXISTS specifications jsonb,
ADD COLUMN IF NOT EXISTS sku text,
ADD COLUMN IF NOT EXISTS tags text[];

CREATE INDEX IF NOT EXISTS products_sku_idx ON public.products (sku);

NOTIFY pgrst, 'reload schema';
