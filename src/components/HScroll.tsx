import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type HScrollProps = {
  children: ReactNode;
  /** Classes for the outer wrapper (margins). */
  className?: string;
  /** Classes for the scrolling row (gap, padding, snap). */
  innerClassName?: string;
  /** Small text under the row on phones, e.g. "Swipe for more". */
  hint?: string;
  ariaLabel?: string;
};

/**
 * Horizontal row that makes it obvious there is more to see:
 * fading edges, arrow buttons, a gentle nudge on first view and an optional "Swipe" hint.
 */
export function HScroll({ children, className, innerClassName, hint, ariaLabel }: HScrollProps) {
  const ref = useRef<HTMLDivElement>(null);
  const nudged = useRef(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, []);

  // Re-measure when the content changes and nudge once so people see the row moves.
  useEffect(() => {
    update();
    const el = ref.current;
    if (!el || nudged.current || el.scrollWidth <= el.clientWidth + 4) return;
    nudged.current = true;
    const first = window.setTimeout(() => el.scrollBy({ left: 56, behavior: "smooth" }), 900);
    const back = window.setTimeout(() => el.scrollBy({ left: -56, behavior: "smooth" }), 1500);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(back);
    };
  });

  const scroll = (direction: number) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className={className}>
      <div className="relative">
        <div
          ref={ref}
          aria-label={ariaLabel}
          className={cn(
            "flex overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            innerClassName,
          )}
        >
          {children}
        </div>
        {canLeft ? (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent" />
            <button
              type="button"
              aria-label="Scroll left"
              onClick={() => scroll(-1)}
              className="absolute left-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border bg-background/95 text-foreground shadow-md hover:text-primary"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        ) : null}
        {canRight ? (
          <>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent" />
            <button
              type="button"
              aria-label="Scroll right"
              onClick={() => scroll(1)}
              className="absolute right-1 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md hover:opacity-90"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        ) : null}
      </div>
      {hint && canRight ? (
        <p className="mt-1.5 flex items-center justify-end gap-1 pr-1 text-[11px] font-medium text-muted-foreground md:hidden">
          {hint}
          <ChevronRight className="h-3 w-3 animate-pulse" />
        </p>
      ) : null}
    </div>
  );
}
