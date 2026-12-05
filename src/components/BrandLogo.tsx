import { cn } from "@/lib/utils";

const LOGO_SRC =
  "https://yrgsfsxwyarglcwfemmi.supabase.co/storage/v1/object/public/product-images/Techify%20PRINTERS%20KE%20Blue%20Subtitle.png";

type BrandLogoProps = {
  alt?: string;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
};

// African-map "T" icon (cropped from the brand lockup) + wordmark.
// Wordmark colours adapt to the active theme so the brand stays legible in dark mode.
export function BrandLogo({ alt = "Techify Printers KE", className }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)} aria-label={alt}>
      <span
        aria-hidden="true"
        className="block h-11 shrink-0 sm:h-12"
        style={{
          aspectRatio: "416 / 461",
          backgroundImage: 'url("' + LOGO_SRC + '")',
          backgroundRepeat: "no-repeat",
          backgroundSize: "415% auto",
          backgroundPosition: "17% 50.6%",
        }}
      />
      <span className="inline-flex flex-col leading-none">
        <span className="text-2xl font-extrabold tracking-tight dark:text-white sm:text-3xl">
          Techify
        </span>
        <span className="mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#063a87] dark:text-white sm:text-[0.7rem]">
          Printers KE
        </span>
      </span>
    </div>
  );
}
