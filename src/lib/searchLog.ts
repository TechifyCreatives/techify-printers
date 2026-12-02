import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { normalizeSearchTerm } from "@/lib/search";

/**
 * Records what shoppers search for (including searches that return nothing)
 * into the `search_logs` table so the admin "Search Insights" report can show
 * demand, including products the store does not stock yet.
 *
 * Logging is fire-and-forget: it never blocks or breaks the storefront.
 */

export type SearchLogSource = "search" | "suggestion" | "typeahead";

const SESSION_KEY = "techify-search-session";
const DEDUPE_WINDOW_MS = 30 * 1000;
const recent = new Map<string, number>();

// search_logs is not in the generated Database types, so use an untyped client.
const db = supabase as unknown as SupabaseClient;

function getSessionId() {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function getDevice() {
  if (typeof window === "undefined") return null;
  const width = window.innerWidth;
  if (width < 768) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

export function logSearch(params: {
  categoryGroup?: string | null;
  query: string;
  resultsCount: number;
  source?: SearchLogSource;
}) {
  const query = params.query.trim().slice(0, 200);
  if (query.length < 2) return;

  const normalized = normalizeSearchTerm(query);
  if (!normalized) return;

  const source = params.source || "search";
  const dedupeKey = `${source}:${normalized}`;
  const now = Date.now();
  const last = recent.get(dedupeKey);
  if (last && now - last < DEDUPE_WINDOW_MS) return;
  recent.set(dedupeKey, now);

  void (async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      await db.from("search_logs").insert({
        category_group: params.categoryGroup || null,
        device: getDevice(),
        normalized_query: normalized,
        page_path: window.location.pathname,
        query,
        results_count: Math.max(0, Math.round(params.resultsCount)),
        session_id: getSessionId(),
        source,
        user_id: session?.user?.id ?? null,
      });
    } catch {
      // Ignore: search logging must never affect shoppers.
    }
  })();
}
