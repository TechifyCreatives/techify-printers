-- =====================================================================
-- TECHIFY KENYA — PRODUCTION READINESS MIGRATIONS
-- Run this entire script in your Supabase SQL Editor.
-- All statements are idempotent (safe to re-run).
-- Prerequisites: DATABASE_SETUP.sql and DATABASE_SETUP_REPAIRS_AND_BANNERS.sql
--   must have been run first.
-- =====================================================================


-- =====================================================================
-- 1. ANNOUNCEMENTS TABLE
--    Powers the dynamic top-bar announcement in the Navbar.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.announcements (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  text        TEXT        NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500),
  url         TEXT,
  is_active   BOOLEAN     NOT NULL DEFAULT true,
  priority    INTEGER     NOT NULL DEFAULT 0,
  starts_at   TIMESTAMPTZ,
  ends_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active_priority
  ON public.announcements(is_active, priority DESC)
  WHERE is_active = true;

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active announcements viewable by everyone" ON public.announcements;
CREATE POLICY "Active announcements viewable by everyone"
  ON public.announcements FOR SELECT
  USING (
    is_active = true
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at   IS NULL OR ends_at   >= now())
  );

DROP POLICY IF EXISTS "Admins can view all announcements" ON public.announcements;
CREATE POLICY "Admins can view all announcements"
  ON public.announcements FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Only admins can insert announcements" ON public.announcements;
CREATE POLICY "Only admins can insert announcements"
  ON public.announcements FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Only admins can update announcements" ON public.announcements;
CREATE POLICY "Only admins can update announcements"
  ON public.announcements FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Only admins can delete announcements" ON public.announcements;
CREATE POLICY "Only admins can delete announcements"
  ON public.announcements FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON public.announcements;
CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- =====================================================================
-- 2. ADMIN AUDIT LOG TABLE
--    Tracks key administrative actions for security & compliance.
--    Inserts are performed only via the service-role (supabaseAdmin).
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id  UUID        NOT NULL,
  action         TEXT        NOT NULL,        -- e.g. 'create', 'update', 'delete'
  resource_type  TEXT        NOT NULL,        -- e.g. 'product', 'order', 'banner'
  resource_id    TEXT,
  details        JSONB,
  ip_address     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_admin_user  ON public.admin_audit_log(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_resource     ON public.admin_audit_log(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at   ON public.admin_audit_log(created_at DESC);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view audit log" ON public.admin_audit_log;
CREATE POLICY "Admins can view audit log"
  ON public.admin_audit_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Inserts are blocked via RLS; service role bypasses RLS entirely.
DROP POLICY IF EXISTS "No direct client inserts to audit log" ON public.admin_audit_log;
CREATE POLICY "No direct client inserts to audit log"
  ON public.admin_audit_log FOR INSERT
  WITH CHECK (false);


-- =====================================================================
-- 3. HERO BANNERS — ADD SCHEDULING & MOBILE IMAGE COLUMNS
-- =====================================================================

ALTER TABLE public.hero_banners
  ADD COLUMN IF NOT EXISTS starts_at        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ends_at          TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS mobile_image_url TEXT;


-- =====================================================================
-- 4. HOMEPAGE BANNERS — ADD SCHEDULING & SECTION COLUMNS
-- =====================================================================

ALTER TABLE public.homepage_banners
  ADD COLUMN IF NOT EXISTS starts_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ends_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS section    TEXT;    -- e.g. 'laptops', 'smartphones', 'tvs'

CREATE INDEX IF NOT EXISTS idx_homepage_banners_section
  ON public.homepage_banners(section)
  WHERE section IS NOT NULL;


-- =====================================================================
-- 5. SEED: default announcement (edit or delete via admin dashboard)
-- =====================================================================

INSERT INTO public.announcements (text, is_active, priority)
VALUES ('Get up to 60% OFF the latest Tech - Limited Time Offer!', true, 10)
ON CONFLICT DO NOTHING;


-- =====================================================================
-- MIGRATION COMPLETE
-- Next steps:
--   1. Run this script in Supabase SQL Editor.
--   2. Deploy the updated application code.
--   3. Visit /admin/announcements to manage the announcement bar.
-- =====================================================================
