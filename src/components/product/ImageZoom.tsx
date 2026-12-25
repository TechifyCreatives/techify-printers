import { imageFallback, optimizedImage } from "@/lib/image";
import { useState, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";

interface ImageZoomProps {
  src: string;
  alt: string;
  className?: string;
}

export function ImageZoom({ src, alt, className }: ImageZoomProps) {
  const [isZooming, setIsZooming] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50 });
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;

    setZoomPosition({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  }, []);

  const handleMouseEnter = useCallback(() => {
    setIsZooming(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsZooming(false);
    setZoomPosition({ x: 50, y: 50 });
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative overflow-hidden cursor-zoom-in",
        className
      )}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Base image */}
      <img
        src={optimizedImage(src, 960)} onError={imageFallback(src)}
        alt={alt}
        className="w-full h-full object-contain transition-opacity"
        style={{ opacity: isZooming ? 0 : 1 }}
        loading="eager"
      />

      {/* Zoomed image */}
      <div
        className={cn(
          "absolute inset-0 transition-opacity duration-150",
          isZooming ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        style={{
          backgroundImage: `url(${src})`,
          backgroundSize: "200%",
          backgroundPosition: `${zoomPosition.x}% ${zoomPosition.y}%`,
          backgroundRepeat: "no-repeat",
        }}
      />

      {/* Magnifier cursor indicator */}
      {isZooming && (
        <div
          className="absolute w-24 h-24 border-2 border-primary/50 rounded-full pointer-events-none bg-primary/5"
          style={{
            left: `${zoomPosition.x}%`,
            top: `${zoomPosition.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        />
      )}
    </div>
  );
}
