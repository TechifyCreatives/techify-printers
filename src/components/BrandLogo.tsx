import { cn } from "@/lib/utils";

type BrandLogoProps = {
  alt?: string;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
};

// Two versions of the logo: dark lettering for light mode, white lettering for dark mode.
// Both have a transparent background.
export function BrandLogo({
  alt = "Techify Store Africa",
  className,
  imageClassName,
  loading = "eager",
}: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center", className)}>
      <img
        src="/brand/techify-logo.png"
        alt={alt}
        loading={loading}
        decoding="async"
        className={cn("h-14 w-auto object-contain dark:hidden", imageClassName)}
      />
      <img
        src="/brand/techify-logo-dark.png"
        alt={alt}
        loading={loading}
        decoding="async"
        className={cn("hidden h-14 w-auto object-contain dark:block", imageClassName)}
      />
    </div>
  );
}
