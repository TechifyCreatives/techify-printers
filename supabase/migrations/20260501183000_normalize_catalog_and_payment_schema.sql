ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS checkout_session_id TEXT,
  ADD COLUMN IF NOT EXISTS mpesa_checkout_request_id TEXT,
  ADD COLUMN IF NOT EXISTS mpesa_merchant_request_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_failed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_failure_reason TEXT,
  ADD COLUMN IF NOT EXISTS payment_initiated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_status TEXT;

UPDATE public.orders
SET payment_status = CASE
  WHEN mpesa_code IS NOT NULL OR status IN ('paid', 'completed') THEN 'paid'
  WHEN status = 'processing' THEN 'initiated'
  WHEN status = 'failed' THEN 'failed'
  WHEN status = 'cancelled' THEN 'cancelled'
  ELSE COALESCE(NULLIF(payment_status, ''), 'pending')
END;

UPDATE public.orders
SET payment_confirmed_at = COALESCE(payment_confirmed_at, created_at)
WHERE payment_status = 'paid';

UPDATE public.orders
SET payment_failed_at = COALESCE(payment_failed_at, created_at)
WHERE payment_status IN ('failed', 'cancelled', 'timeout');

ALTER TABLE public.orders
  ALTER COLUMN payment_status SET DEFAULT 'pending';

UPDATE public.orders
SET payment_status = 'pending'
WHERE payment_status IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN payment_status SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_checkout_session_id
  ON public.orders (checkout_session_id)
  WHERE checkout_session_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_mpesa_checkout_request_id
  ON public.orders (mpesa_checkout_request_id)
  WHERE mpesa_checkout_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_payment_status
  ON public.orders (payment_status);

CREATE INDEX IF NOT EXISTS idx_orders_payment_status_status
  ON public.orders (payment_status, status);

CREATE INDEX IF NOT EXISTS idx_orders_payment_initiated_at
  ON public.orders (payment_initiated_at)
  WHERE payment_initiated_at IS NOT NULL;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS condition TEXT;

UPDATE public.products
SET condition = CASE
  WHEN LOWER(COALESCE(condition, '')) = 'refurbished' THEN 'refurbished'
  ELSE 'new'
END;

ALTER TABLE public.products
  ALTER COLUMN condition SET DEFAULT 'new';

UPDATE public.products
SET condition = 'new'
WHERE condition IS NULL;

ALTER TABLE public.products
  ALTER COLUMN condition SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_condition_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_condition_check
      CHECK (condition IN ('new', 'refurbished'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_products_condition
  ON public.products (condition);

WITH required_categories(name, description) AS (
  VALUES
    ('Laptops', 'Portable computers for work, school, and gaming.'),
    ('Desktops', 'Desktop computers and all-in-one systems.'),
    ('Printers', 'Printers, scanners, and office print solutions.'),
    ('Accessories', 'Essential accessories, wearables, and add-ons.'),
    ('Smart Phones', 'Smart phones and mobile devices for every budget.'),
    ('Tablets', 'Tablets for entertainment, work, and study.'),
    ('TVs', 'Televisions and big-screen entertainment.'),
    ('Audio', 'Headphones, speakers, and audio gear.'),
    ('CCTV Cameras', 'Security cameras and surveillance systems.')
)
INSERT INTO public.categories (name, description)
SELECT name, description
FROM required_categories required_category
WHERE NOT EXISTS (
  SELECT 1
  FROM public.categories existing_category
  WHERE LOWER(existing_category.name) = LOWER(required_category.name)
);

WITH canonical_descriptions(name, description) AS (
  VALUES
    ('Laptops', 'Portable computers for work, school, and gaming.'),
    ('Desktops', 'Desktop computers and all-in-one systems.'),
    ('Printers', 'Printers, scanners, and office print solutions.'),
    ('Accessories', 'Essential accessories, wearables, and add-ons.'),
    ('Smart Phones', 'Smart phones and mobile devices for every budget.'),
    ('Tablets', 'Tablets for entertainment, work, and study.'),
    ('TVs', 'Televisions and big-screen entertainment.'),
    ('Audio', 'Headphones, speakers, and audio gear.'),
    ('CCTV Cameras', 'Security cameras and surveillance systems.')
)
UPDATE public.categories category
SET description = canonical_description.description
FROM canonical_descriptions canonical_description
WHERE LOWER(category.name) = LOWER(canonical_description.name);

WITH category_mapping(source_name, target_name) AS (
  VALUES
    ('Smartphones', 'Smart Phones'),
    ('Feature Phones', 'Smart Phones'),
    ('Desktops & All-in-One', 'Desktops'),
    ('Printers & Scanners', 'Printers'),
    ('Televisions', 'TVs'),
    ('Smart Watches', 'Accessories'),
    ('Networking', 'Accessories'),
    ('Softwares', 'Accessories'),
    ('Washing Machines', 'Accessories')
),
source_target AS (
  SELECT
    source_category.id AS source_id,
    target_category.id AS target_id
  FROM category_mapping mapping
  JOIN public.categories source_category
    ON LOWER(source_category.name) = LOWER(mapping.source_name)
  JOIN public.categories target_category
    ON LOWER(target_category.name) = LOWER(mapping.target_name)
  WHERE source_category.id <> target_category.id
)
UPDATE public.products product
SET category_id = source_target.target_id
FROM source_target
WHERE product.category_id = source_target.source_id;

DELETE FROM public.categories category
WHERE LOWER(category.name) NOT IN (
  'laptops',
  'desktops',
  'printers',
  'accessories',
  'smart phones',
  'tablets',
  'tvs',
  'audio',
  'cctv cameras'
)
AND NOT EXISTS (
  SELECT 1
  FROM public.products product
  WHERE product.category_id = category.id
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_name_lower_unique
  ON public.categories (LOWER(name));
