import { imageFallback, optimizedImage, optimizedSrcSet } from "@/lib/image";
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

/** Graceful empty-state shown when no active hero slides exist in the database. */
function HeroEmptyState() {
  return (
    <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card px-6 py-12 sm:px-12 sm:py-16">
      <div className="relative z-10 mx-auto max-w-3xl text-center">
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          Nairobi printing, delivered countrywide
        </span>
        <h1 className="mb-3 text-3xl font-extrabold tracking-tight sm:text-5xl">Print anything. Look professional.</h1>
        <p className="mx-auto mb-7 max-w-xl text-sm text-muted-foreground sm:text-base">Business cards, banners, signage, branded apparel and promotional printing. Upload your artwork and get it fast.</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/products"><Button size="lg" className="px-6">Shop all products</Button></Link>
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer"><Button size="lg" variant="outline" className="px-6">Order on WhatsApp</Button></a>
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

  if (!loaded) {
    return (
      <div className="min-h-[300px] md:min-h-[420px] animate-pulse bg-muted" />
    );
  }

  if (slides.length === 0) {
    return <HeroEmptyState />;
  }

  return (
    <div ref={carouselRef} className="relative overflow-hidden rounded-2xl">
      <Carousel className="w-full">
        <CarouselContent>
          {slides.map((slide, index) => {
            const hasText = Boolean(
              slide.title || slide.subtitle || slide.description || slide.eyebrow,
            );

            if (!hasText) {
              return (
                <CarouselItem key={slide.id}>
                  <div className="relative overflow-hidden rounded-2xl">
                    <picture>
                      {slide.mobile_image_url && (
                        <source media="(max-width: 767px)" srcSet={slide.mobile_image_url} />
                      )}
                      <img
                        src={optimizedImage(slide.image_url, 1280)}
                      srcSet={optimizedSrcSet(slide.image_url, [640, 960, 1280, 1920])}
                      sizes="100vw"
                      onError={imageFallback(slide.image_url)}
                        alt={slide.title || "Hero slide " + (index + 1)}
                        className="block aspect-[3/1] w-full object-cover"
                        width={1920}
                        height={640}
                        loading={index === 0 ? "eager" : "lazy"}
                        decoding={index === 0 ? "sync" : "async"}
                        fetchPriority={index === 0 ? "high" : "low"}
                      />
                    </picture>
                    {slide.cta_link ? (
                      <Link
                        to={slide.cta_link}
                        className="absolute inset-0 z-[5]"
                        aria-label={"Open " + slide.cta_link}
                      />
                    ) : null}
                  </div>
                </CarouselItem>
              );
            }

            return (
              <CarouselItem key={slide.id}>
                <div className="relative overflow-hidden rounded-2xl bg-[#e7f1fb] md:aspect-[3/1]">
                  {/* Banner image fills the hero on every screen; the wording sits over it, as on desktop */}
                  <picture>
                    {slide.mobile_image_url && (
                      <source media="(max-width: 767px)" srcSet={slide.mobile_image_url} />
                    )}
                    <img
                      src={optimizedImage(slide.image_url, 1280)}
                      srcSet={optimizedSrcSet(slide.image_url, [640, 960, 1280, 1920])}
                      sizes="100vw"
                      onError={imageFallback(slide.image_url)}
                      alt={slide.title || "Hero slide " + (index + 1)}
                      className="absolute inset-0 h-full w-full object-cover"
                      width={1920}
                      height={640}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding={index === 0 ? "sync" : "async"}
                      fetchPriority={index === 0 ? "high" : "low"}
                    />
                  </picture>
                  <div className="relative z-10 flex min-h-[340px] flex-col items-center justify-center px-5 py-10 text-center md:h-full md:min-h-0 md:px-10 md:py-0">
                    <div className="mx-auto max-w-2xl">
                      {slide.eyebrow && (
                        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#00196a] sm:text-sm">
                          {slide.eyebrow}
                        </p>
                      )}
                      {slide.title && (
                        <h2 className="text-3xl font-extrabold leading-[1.05] tracking-tight text-[#00196a] sm:text-4xl md:text-5xl">
                          {slide.title}
                        </h2>
                      )}
                      {slide.subtitle && (
                        <p className="mt-2 text-lg font-semibold text-[#00196a] md:text-2xl">
                          {slide.subtitle}
                        </p>
                      )}
                      {slide.description && (
                        <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-[#00196a] sm:text-base md:text-lg">
                          {slide.description}
                        </p>
                      )}
                      {slide.cta_text && slide.cta_link && (
                        <div className="mt-5 flex justify-center md:mt-7">
                          <Button
                            asChild
                            size="lg"
                            className="rounded-lg bg-[#1746d4] px-8 py-6 text-base font-bold text-white shadow-md hover:bg-[#1238b0]"
                          >
                            <Link to={slide.cta_link}>{slide.cta_text}</Link>
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </CarouselItem>
            );
          })}
        </CarouselContent>

        {slides.length > 1 && (
          <>
            <CarouselPrevious className="left-4 hover-glow border-[#00196a]/20 bg-white/80 text-[#00196a] hover:bg-white" />
            <CarouselNext
              className="right-4 hover-glow border-[#00196a]/20 bg-white/80 text-[#00196a] hover:bg-white"
              data-carousel-next
            />
          </>
        )}
      </Carousel>
    </div>
  );
};
