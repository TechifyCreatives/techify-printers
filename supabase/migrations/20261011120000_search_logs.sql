-- Search Insights: records what shoppers search for on the storefront
-- (including searches that return no products) for the admin report at
-- /admin/search-insights. Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.search_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query text NOT NULL CHECK (char_length(query) BETWEEN 1 AND 200),
  normalized_query text NOT NULL CHECK (char_length(normalized_query) BETWEEN 1 AND 200),
  results_count integer NOT NULL DEFAULT 0 CHECK (results_count >= 0),
  source text NOT NULL DEFAULT 'search' CHECK (source IN ('search', 'suggestion', 'typeahead')),
  category_group text CHECK (category_group IS NULL OR char_length(category_group) <= 60),
  device text CHECK (device IS NULL OR device IN ('mobile', 'tablet', 'desktop')),
  page_path text CHECK (page_path IS NULL OR char_length(page_path) <= 300),
  session_id text CHECK (session_id IS NULL OR char_length(session_id) <= 64),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS search_logs_created_at_idx ON public.search_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS search_logs_normalized_query_idx ON public.search_logs (normalized_query);
CREATE INDEX IF NOT EXISTS search_logs_zero_results_idx ON public.search_logs (created_at DESC) WHERE results_count = 0;

ALTER TABLE public.search_logs ENABLE ROW LEVEL SECURITY;

-- Any visitor (signed in or not) may record a search, but only as themselves.
DROP POLICY IF EXISTS "Anyone can log searches" ON public.search_logs;
CREATE POLICY "Anyone can log searches"
  ON public.search_logs
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

-- Only admins can read the search report.
DROP POLICY IF EXISTS "Admins can read search logs" ON public.search_logs;
CREATE POLICY "Admins can read search logs"
  ON public.search_logs
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can clear old search logs.
DROP POLICY IF EXISTS "Admins can delete search logs" ON public.search_logs;
CREATE POLICY "Admins can delete search logs"
  ON public.search_logs
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

GRANT INSERT ON public.search_logs TO anon, authenticated;
GRANT SELECT, DELETE ON public.search_logs TO authenticated;
