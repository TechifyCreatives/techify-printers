import type { SyntheticEvent } from "react";

// Product and banner photos live in Supabase storage at full camera size.
// In production they are served through Vercel image optimisation, which
// resizes and converts them (see "images" in vercel.json).
const SUPABASE_PUBLIC = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//;
const WIDTHS = [320, 480, 640, 960, 1280, 1920];
const QUALITY = 75;

const canOptimise = (src: string) => import.meta.env.PROD && SUPABASE_PUBLIC.test(src);

const optimisedUrl = (src: string, width: number) =>
  "/_vercel/image?url=" + encodeURIComponent(src) + "&w=" + width + "&q=" + QUALITY;

/** Returns a resized, compressed version of a storage image for the given display width. */
export function optimizedImage(src: string | null | undefined, width: number): string | undefined {
  if (!src) return undefined;
  if (!canOptimise(src)) return src;
  const size = WIDTHS.find((candidate) => candidate >= width) ?? WIDTHS[WIDTHS.length - 1];
  return optimisedUrl(src, size);
}

/** Builds a srcset so the browser can pick the smallest image that fits the screen. */
export function optimizedSrcSet(src: string | null | undefined, widths: number[]): string | undefined {
  if (!src || !canOptimise(src)) return undefined;
  return widths
    .filter((width) => WIDTHS.includes(width))
    .map((width) => optimisedUrl(src, width) + " " + width + "w")
    .join(", ");
}

/** Falls back to the original file if the optimised version cannot be loaded. */
export function imageFallback(src: string | null | undefined) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (!src || img.dataset.fallback) return;
    img.dataset.fallback = "1";
    img.removeAttribute("srcset");
    img.src = src;
  };
}
