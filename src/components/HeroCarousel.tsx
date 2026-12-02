import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

interface HeroSlide {
  id: string;
  image_url: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  description: string | null;
  cta_text: string | null;
  cta_link: string | null;
  mobile_image_url: string | null;
  position: number;
  starts_at: string | null;
  ends_at: string | null;
}

function isSlideScheduled(slide: HeroSlide): boolean {
  const now = Date.now();
  if (slide.starts_at && new Date(slide.starts_at).getTime() > now) return false;
  if (slide.ends_at && new Date(slide.ends_at).getTime() < now) return false;
  return true;
}

/** Graceful empty-state shown when no active hero slides exist in the database. */
function HeroEmptyState() {
  return (
    <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card px-6 py-12 sm:px-12 sm:py-16">
      <img src="https://images.unsplash.com/photo-1503694978374-8a2fa686963a?auto=format&fit=crop&w=1600&q=70" alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-br from-background/85 via-background/70 to-background/85" />
      <div className="relative z-10 mx-auto max-w-3xl text-center">
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          Nairobi printing, delivered countrywide
        </span>
        <h1 className="mb-3 text-3xl font-extrabold tracking-tight sm:text-5xl">Print anything. Look professional.</h1>
        <p className="mx-auto mb-7 max-w-xl text-sm text-muted-foreground sm:text-base">Business cards, banners, signage, branded apparel, stickers and promotional printing. Upload your artwork, choose your options and get it fast, with same day options in Nairobi.</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/products"><Button size="lg" className="px-6">Shop all products</Button></Link>
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><Button size="lg" variant="outline" className="px-6">Order on WhatsApp</Button></a>
        </div>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
          <span>Same day options in Nairobi</span>
          <span>Free design proof</span>
          <span>Pay with M-Pesa</span>
          <span>Delivery to all 47 counties</span>
        </div>
      </div>
    </section>
  );
}

export const HeroCarousel = () => {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadSlides = async () => {
      const { data } = await supabase
        .from("hero_banners")
        .select("*")
        .eq("is_active", true)
        .order("position", { ascending: true });

      if (!mounted) return;

      const now = Date.now();
      const activeSlides = ((data || []) as HeroSlide[]).filter((s) => {
        if (s.starts_at && new Date(s.starts_at).getTime() > now) return false;
        if (s.ends_at && new Date(s.ends_at).getTime() < now) return false;
        return true;
      });

      setSlides(activeSlides);
      setLoaded(true);
    };

    loadSlides();

    const channel = supabase
      .channel("hero-banners-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "hero_banners" },
        () => {
          loadSlides();
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  // Auto-advance carousel every 4 seconds
  useEffect(() => {
    if (slides.length <= 1) return;

    const interval = setInterval(() => {
      const nextButton = carouselRef.current?.querySelector(
        "[data-carousel-next]",
      ) as HTMLButtonElement;
      nextButton?.click();
    }, 4000);

    return () => clearInterval(interval);
  }, [slides.length]);

  // Don't render anything until we know what slides to show (avoids layout shift)
  if (!loaded) {
    return (
      <div className="min-h-[300px] md:min-h-[420px] animate-pulse bg-muted" />
    );
  }

  if (slides.length === 0) {
    return <HeroEmptyState />;
  }

  return (
    <div ref={carouselRef} className="relative overflow-hidden">
      <Carousel className="w-full">
        <CarouselContent>
          {slides.map((slide, index) => (
            <CarouselItem key={slide.id}>
              <div className="relative aspect-[9/7] w-full overflow-hidden md:aspect-[3/1]">
                {/* Background image — mobile/desktop aware */}
                <picture>
                  {slide.mobile_image_url && (
                    <source
                      media="(max-width: 767px)"
                      srcSet={slide.mobile_image_url}
                    />
                  )}
                  <img
                    src={slide.image_url}
                    alt={slide.title || `Hero slide ${index + 1}`}
                    className="absolute inset-0 h-full w-full object-cover"
                    width={1920}
                    height={800}
                    loading={index === 0 ? "eager" : "lazy"}
                    decoding={index === 0 ? "sync" : "async"}
                    fetchPriority={index === 0 ? "high" : "low"}
                  />
                </picture>

                {/* Gradient overlay */}
                {slide.title || slide.subtitle || slide.description ? (
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-transparent" />
                ) : slide.cta_link ? (
                  // Designed banners carry their own text: the whole banner is the link.
                  <Link to={slide.cta_link} className="absolute inset-0 z-[5]" aria-label={`Open ${slide.cta_link}`} />
                ) : null}

                {/* Text content overlay */}
                <div className={`absolute inset-0 flex items-center ${slide.title || slide.subtitle || slide.description ? "" : "hidden"}`}>
                  <div className="container mx-auto px-6 md:px-12">
                    <div className="max-w-xl text-white">
                      {slide.eyebrow && (
                        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/80 md:text-sm">
                          {slide.eyebrow}
                        </p>
                      )}
                      <h2 className="text-3xl font-extrabold leading-tight md:text-5xl">
                        {slide.title}
                      </h2>
                      {slide.subtitle && (
                        <p className="mt-2 text-lg font-medium text-white/90 md:text-2xl">
                          {slide.subtitle}
                        </p>
                      )}
                      {slide.description && (
                        <p className="mt-3 text-sm text-white/75 md:text-base line-clamp-2">
                          {slide.description}
                        </p>
                      )}
                      {slide.cta_text && slide.cta_link && (
                        <div className="mt-6">
                          <Button
                            asChild
                            size="lg"
                            className="font-bold shadow-lg"
                          >
                            <Link to={slide.cta_link}>{slide.cta_text}</Link>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>

        {slides.length > 1 && (
          <>
            <CarouselPrevious className="left-4 hover-glow bg-white/20 text-white hover:bg-white/40 border-white/30" />
            <CarouselNext
              className="right-4 hover-glow bg-white/20 text-white hover:bg-white/40 border-white/30"
              data-carousel-next
            />
          </>
        )}
      </Carousel>
    </div>
  );
};
