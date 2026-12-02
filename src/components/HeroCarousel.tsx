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
    <div className="relative flex min-h-[300px] md:min-h-[420px] items-center justify-center overflow-hidden bg-gradient-to-br from-primary/10 via-background to-primary/5">
      {/* decorative circles */}
      <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-primary/5 blur-3xl" />
      <div className="absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-primary/5 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 ring-2 ring-primary/20">
          <Sparkles className="h-8 w-8 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-bold md:text-3xl">Coming Soon</h2>
          <p className="mt-2 text-sm text-muted-foreground md:text-base">
            Exciting deals are being prepared for you.
          </p>
        </div>
        <Button asChild size="lg" className="mt-2">
          <Link to="/products">Browse All Products</Link>
        </Button>
      </div>
    </div>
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
