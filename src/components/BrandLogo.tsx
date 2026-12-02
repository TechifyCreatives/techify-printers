import { cn } from "@/lib/utils";

type BrandLogoProps = {
  alt?: string;
  className?: string;
  imageClassName?: string;
  loading?: "eager" | "lazy";
};

// Text wordmark: "Techify" with "Printers KE" stacked below in the brand accent.
export function BrandLogo({ alt = "Techify Printers", className }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex flex-col leading-none", className)} aria-label={alt}>
      <span className="text-2xl font-extrabold tracking-tight">Techify</span>
      <span className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-[hsl(var(--secondary))]">
        Printers KE
      </span>
    </div>
  );
}
