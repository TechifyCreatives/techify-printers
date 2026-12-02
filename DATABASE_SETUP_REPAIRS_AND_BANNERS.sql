-- =====================================================================
-- Production-ready SQL: repair_requests, homepage_banners, hero_banners
-- Compatible with PostgreSQL / Supabase. Idempotent where possible.
-- Assumes:
--   - public.has_role(uuid, app_role) function exists (returns boolean)
--   - public.update_updated_at_column() trigger function exists
-- =====================================================================

-- ---------- 1. REPAIR REQUESTS -----------------------------------------
DO $$ BEGIN
  CREATE TYPE public.repair_status AS ENUM ('pending', 'in_progress', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.repair_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_type TEXT NOT NULL CHECK (char_length(device_type) BETWEEN 1 AND 100),
  issue_description TEXT NOT NULL CHECK (char_length(issue_description) BETWEEN 5 AND 2000),
  customer_name TEXT NOT NULL CHECK (char_length(customer_name) BETWEEN 1 AND 150),
  phone_number TEXT NOT NULL CHECK (char_length(phone_number) BETWEEN 7 AND 20),
  status public.repair_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_repair_requests_status     ON public.repair_requests(status);
CREATE INDEX IF NOT EXISTS idx_repair_requests_created_at ON public.repair_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repair_requests_phone      ON public.repair_requests(phone_number);

ALTER TABLE public.repair_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit a repair request"
  ON public.repair_requests FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can view all repair requests"
  ON public.repair_requests FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update repair requests"
  ON public.repair_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete repair requests"
  ON public.repair_requests FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_repair_requests_updated_at
  BEFORE UPDATE ON public.repair_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- ---------- 2. HOMEPAGE BANNERS ----------------------------------------
CREATE TABLE IF NOT EXISTS public.homepage_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url  TEXT    NOT NULL,
  eyebrow    TEXT,
  title      TEXT    NOT NULL,
  subtitle   TEXT,
  cta_text   TEXT,
  cta_link   TEXT,
  align      TEXT    NOT NULL DEFAULT 'left' CHECK (align IN ('left', 'right')),
  theme      TEXT    NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  position   INTEGER NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_homepage_banners_position ON public.homepage_banners(position);
CREATE INDEX IF NOT EXISTS idx_homepage_banners_active   ON public.homepage_banners(is_active);

ALTER TABLE public.homepage_banners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active homepage banners are viewable by everyone"
  ON public.homepage_banners FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can insert homepage banners"
  ON public.homepage_banners FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update homepage banners"
  ON public.homepage_banners FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete homepage banners"
  ON public.homepage_banners FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_homepage_banners_updated_at
  BEFORE UPDATE ON public.homepage_banners
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- ---------- 3. HERO BANNERS --------------------------------------------
CREATE TABLE IF NOT EXISTS public.hero_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url   TEXT    NOT NULL,
  eyebrow     TEXT,
  title       TEXT    NOT NULL,
  subtitle    TEXT,
  description TEXT,
  cta_text    TEXT,
  cta_link    TEXT,
  position    INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hero_banners_position ON public.hero_banners(position);
CREATE INDEX IF NOT EXISTS idx_hero_banners_active   ON public.hero_banners(is_active);

ALTER TABLE public.hero_banners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active hero banners are viewable by everyone"
  ON public.hero_banners FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can insert hero banners"
  ON public.hero_banners FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can update hero banners"
  ON public.hero_banners FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Only admins can delete hero banners"
  ON public.hero_banners FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_hero_banners_updated_at
  BEFORE UPDATE ON public.hero_banners
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
