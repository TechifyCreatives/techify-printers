import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Announcement {
  id: string;
  text: string;
  url: string | null;
  priority: number;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
}

interface UseAnnouncementResult {
  announcement: Announcement | null;
  isLoading: boolean;
}

/**
 * Fetches the highest-priority active announcement from the database.
 * Subscribes to realtime updates so the bar refreshes without a page reload.
 * Returns null when there is no active announcement (bar should be hidden).
 */
export function useAnnouncement(): UseAnnouncementResult {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadAnnouncement = async () => {
      const now = new Date().toISOString();
      const { data } = await supabase
        .from("announcements")
        .select("id, text, url, priority, is_active, starts_at, ends_at")
        .eq("is_active", true)
        .or(`starts_at.is.null,starts_at.lte.${now}`)
        .or(`ends_at.is.null,ends_at.gte.${now}`)
        .order("priority", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!mounted) return;
      setAnnouncement((data as Announcement | null) ?? null);
      setIsLoading(false);
    };

    loadAnnouncement();

    const channel = supabase
      .channel("announcements-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "announcements" },
        () => {
          loadAnnouncement();
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  return { announcement, isLoading };
}
