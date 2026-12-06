import { cn } from "@/lib/utils";

const LIGHT_LOGO =
  "https://yrgsfsxwyarglcwfemmi.supabase.co/storage/v1/object/public/product-images/Techify%20PRINTERS%20KE%20Blue%20Subtitle.png";
const DARK_LOGO =
  "https://yrgsfsxwyarglcwfemmi.supabase.co/storage/v1/object/public/product-images/White%20Techify%20logo%20with%20blue%20Africa.png";

type BrandLogoProps = {
  alt?: string;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
};

// The brand lockup cropped to its content and swapped by theme:
// blue-text logo in light mode, white-text logo in dark mode.
export function BrandLogo({ alt = "Techify Printers KE", className }: BrandLogoProps) {
  const crop = {
    aspectRatio: "1324 / 464",
    backgroundRepeat: "no-repeat",
    backgroundSize: "130.5% auto",
    backgroundPosition: "55% 51%",
  };
  return (
    <div className={cn("inline-flex items-center", className)} role="img" aria-label={alt}>
      <span
        aria-hidden="true"
        className="block h-11 shrink-0 dark:hidden sm:h-12"
        style={{ ...crop, backgroundImage: 'url("' + LIGHT_LOGO + '")' }}
      />
      <span
        aria-hidden="true"
        className="hidden h-11 shrink-0 dark:block sm:h-12"
        style={{ ...crop, backgroundImage: 'url("' + DARK_LOGO + '")' }}
      />
    </div>
  );
}
