import { imageFallback, optimizedImage, optimizedSrcSet } from "@/lib/image";
export interface PromoBannerProps {
  image: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  /** Which side the text overlay sits on. The image's empty space should match. */
  align?: "left" | "right";
  /** Light variant (dark text on light image) or dark variant (white text with gradient). */
  theme?: "light" | "dark";
  /** Optional override for the gradient overlay. */
  overlayClassName?: string;
}

export const PromoBanner = ({ image, title }: PromoBannerProps) => {
  return (
    <section className="my-0.5 animate-fade-in md:my-1">
      <div className="relative overflow-hidden rounded-2xl bg-card shadow-lg">
        <img
          src={optimizedImage(image, 1280)} srcSet={optimizedSrcSet(image, [640, 960, 1280, 1920])} sizes="100vw" onError={imageFallback(image)}
          alt={title}
          width={1920}
          height={640}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
      </div>
    </section>
  );
};
