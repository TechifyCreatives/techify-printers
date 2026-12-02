-- WhatsApp order taps from product cards and product pages (shown to admins).
CREATE TABLE IF NOT EXISTS public.whatsapp_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text,
  product_name text,
  size_ml integer,
  price numeric,
  page text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.whatsapp_clicks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can log whatsapp taps" ON public.whatsapp_clicks;
CREATE POLICY "Anyone can log whatsapp taps" ON public.whatsapp_clicks FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Admins read whatsapp taps" ON public.whatsapp_clicks;
CREATE POLICY "Admins read whatsapp taps" ON public.whatsapp_clicks FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
GRANT INSERT ON public.whatsapp_clicks TO anon, authenticated;
GRANT SELECT ON public.whatsapp_clicks TO authenticated;
