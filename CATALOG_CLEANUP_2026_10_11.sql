-- =====================================================================
-- Techify catalogue cleanup (11 Oct 2026)
--
-- Keeps ONLY: Laptops, Printers & Scanners, Accessories (category rows).
-- Deletes:
--   1. every product that is not in one of those three categories
--      (TVs, phones, audio, desktops, IT products, cookers, etc. and any
--      product with no category),
--   2. every product currently under Accessories (clean slate),
--   3. any other category rows.
-- Laptops products are kept.
--
-- HOW TO RUN: Supabase dashboard > SQL Editor > paste ALL of this > Run.
-- Step 1 makes backup copies first, so nothing is lost for good until
-- you drop the backup tables yourself.
-- =====================================================================

BEGIN;

-- ---------- Step 0: the three store categories ----------
CREATE TEMP TABLE keep_categories ON COMMIT DROP AS
SELECT id, name
FROM public.categories
WHERE lower(regexp_replace(name, '[^a-zA-Z]+', '', 'g')) IN (
  'laptops', 'laptop',
  'printersscanners', 'printersandscanners', 'printers', 'printer',
  'accessories', 'accessory'
);

CREATE TEMP TABLE accessories_category ON COMMIT DROP AS
SELECT id FROM keep_categories
WHERE lower(regexp_replace(name, '[^a-zA-Z]+', '', 'g')) IN ('accessories', 'accessory');

CREATE TEMP TABLE products_to_delete ON COMMIT DROP AS
SELECT p.id
FROM public.products p
WHERE p.category_id IS NULL
   OR p.category_id NOT IN (SELECT id FROM keep_categories)
   OR p.category_id IN (SELECT id FROM accessories_category);

-- ---------- Step 1: backups ----------
CREATE TABLE IF NOT EXISTS public.backup_20261011_products AS
SELECT * FROM public.products WHERE false;
INSERT INTO public.backup_20261011_products
SELECT p.* FROM public.products p WHERE p.id IN (SELECT id FROM products_to_delete);

CREATE TABLE IF NOT EXISTS public.backup_20261011_categories AS
SELECT * FROM public.categories WHERE false;
INSERT INTO public.backup_20261011_categories
SELECT c.* FROM public.categories c WHERE c.id NOT IN (SELECT id FROM keep_categories);

-- Backups are admin-only (never exposed through the public API).
ALTER TABLE public.backup_20261011_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_20261011_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.backup_20261011_products FROM anon, authenticated;
REVOKE ALL ON public.backup_20261011_categories FROM anon, authenticated;

-- ---------- Step 2: delete ----------
-- Order history is preserved: order_items.product_id is set to NULL
-- automatically. Variants, reviews and related-product rows cascade.
-- Remove rows that point at the deleted products in helper tables
-- (works whether or not those tables have foreign keys). Orders are NOT touched.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT * FROM (VALUES
      ('product_variants', 'product_id'),
      ('product_reviews', 'product_id'),
      ('wishlists', 'product_id'),
      ('frequently_bought_together', 'product_id'),
      ('frequently_bought_together', 'related_product_id')
    ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = t.tbl AND column_name = t.col
    ) THEN
      EXECUTE format(
        'DELETE FROM public.%I WHERE %I IN (SELECT id FROM products_to_delete)',
        t.tbl, t.col
      );
    END IF;
  END LOOP;
END $$;

DELETE FROM public.products WHERE id IN (SELECT id FROM products_to_delete);

DELETE FROM public.categories WHERE id NOT IN (SELECT id FROM keep_categories);

-- ---------- Step 3: summary ----------
SELECT
  (SELECT count(*) FROM public.backup_20261011_products)   AS products_deleted,
  (SELECT count(*) FROM public.products)                    AS products_remaining,
  (SELECT string_agg(name, ', ' ORDER BY name) FROM public.categories) AS categories_remaining;

COMMIT;

-- ---------------------------------------------------------------------
-- Later, once you are happy with the site, free the space with:
--   DROP TABLE public.backup_20261011_products;
--   DROP TABLE public.backup_20261011_categories;
-- To undo instead (before dropping):
--   INSERT INTO public.categories SELECT * FROM public.backup_20261011_categories;
--   INSERT INTO public.products   SELECT * FROM public.backup_20261011_products;
-- ---------------------------------------------------------------------
