import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PromoBanner, PromoBannerProps } from "@/components/PromoBanner";

interface DBBanner {
  id: string;
  image_url: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  cta_text: string | null;
  cta_link: string | null;
  align: string;
  theme: string;
  position: number;
}

interface Props {
  /** Position-based slot within the homepage layout. */
  index: number;
}

export const DynamicPromoBanner = ({ index }: Props) => {
  const [banners, setBanners] = useState<DBBanner[]>([]);

  useEffect(() => {
    const loadBanners = async () => {
      const { data } = await supabase
        .from("homepage_banners")
        .select("*")
        .eq("is_active", true)
        .order("position", { ascending: true });

      setBanners((data || []) as DBBanner[]);
    };

    loadBanners();

    const channel = supabase
      .channel(`homepage-banners-live-${index}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "homepage_banners" },
        () => {
          loadBanners();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [index]);

  if (banners.length === 0) return null;
  const b = banners[index % banners.length];

  const props: PromoBannerProps = {
    image: b.image_url,
    eyebrow: b.eyebrow || undefined,
    title: b.title,
    subtitle: b.subtitle || undefined,
    ctaLabel: b.cta_text || undefined,
    ctaHref: b.cta_link || undefined,
    align: (b.align as "left" | "right") || "left",
    theme: (b.theme as "light" | "dark") || "light",
  };

  return <PromoBanner {...props} />;
};
