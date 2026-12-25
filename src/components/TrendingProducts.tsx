import { imageFallback, optimizedImage } from "@/lib/image";
import { WhatsAppOrderButton } from "@/components/WhatsAppOrderButton";
// src/components/TrendingProducts.tsx

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LucideIcon } from "lucide-react";
import { ShoppingCart, TrendingUp, Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";

// Use the FULL Product interface matching your database
export interface Product {
  condition: string | null;
  id: string;
  name: string;
  description: string;
  price: number;
  discount_price: number | null;
  stock: number;
  brand: string | null;
  images: string[] | null;
  category_id: string;
  featured: boolean;
  created_at: string;
}

interface TrendingProductsProps {
  icon?: LucideIcon;
  products: Product[];
  onAddToCart: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  title?: string;
}

export const TrendingProducts = ({
  icon: SectionIcon = TrendingUp,
  products,
  onAddToCart,
  onQuickView,
  title = "Trending Now",
}: TrendingProductsProps) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (products.length === 0) {
    return null;
  }

  return (
    <section className="py-12">
      <div className="flex items-center gap-2 mb-6">
        <SectionIcon className="h-6 w-6 text-primary animate-float" />
        <h2 className="text-3xl font-bold">{title}</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {products.slice(0, 4).map((product, index) => {
          const hasDiscount =
            product.discount_price != null && product.discount_price > 0;
          const discount = hasDiscount
            ? Math.round(
                ((product.price - product.discount_price) / product.price) * 100
              )
            : 0;

          return (
            <Card
              key={product.id}
              className="group flex h-full flex-col overflow-hidden hover-lift animate-zoom-in"
              style={{ animationDelay: `${index * 0.1}s` }}
              onMouseEnter={() => setHoveredId(product.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div className="relative overflow-hidden">
                <Link to={`/products/${product.id}`}>
                  <div className="aspect-square overflow-hidden bg-muted/40">
                    {product.images?.[0] ? (
                      <img
                        src={optimizedImage(product.images[0], 480)}
                onError={imageFallback(product.images[0])}
                        alt={product.name || "Product image"}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ShoppingCart className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                </Link>

                {hasDiscount && (
                  <Badge className="absolute top-2 right-2 bg-destructive animate-bounce-in">
                    {discount}% OFF
                  </Badge>
                )}
                <ProductConditionBadge className="absolute left-2 top-2" condition={product.condition} />

                {hoveredId === product.id && onQuickView && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="absolute bottom-2 right-2 animate-slide-up"
                    onClick={(e) => {
                      e.preventDefault();
                      onQuickView(product);
                    }}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    Quick View
                  </Button>
                )}
              </div>

              <CardContent className="flex flex-1 flex-col p-4">
                <div className="min-h-[5.75rem] space-y-2">
                  <Link to={`/products/${product.id}`}>
                    <h3 className="line-clamp-2 min-h-[3rem] font-semibold group-hover:text-primary transition-colors">
                      {product.name}
                    </h3>
                  </Link>
                  <p className="min-h-[1rem] text-xs text-muted-foreground">
                    {product.brand || "\u00A0"}
                  </p>
                </div>

                <div className="mt-auto space-y-3 pt-4">
                  <div className="flex min-h-[3rem] items-start gap-2">
                    {hasDiscount ? (
                      <>
                        <span className="font-bold text-primary">
                          KSh {(product.discount_price as number).toLocaleString()}
                        </span>
                        <span className="text-sm line-through text-muted-foreground">
                          KSh {product.price.toLocaleString()}
                        </span>
                      </>
                    ) : (
                      <span className="font-bold">
                        KSh {product.price.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-auto flex items-center gap-2">
                  <Button
                    size="sm"
                    className="flex-1 hover-pulse"
                    onClick={(event) => { event.preventDefault(); event.stopPropagation(); onAddToCart(product); }}
                    disabled={!product.stock || product.stock <= 0}
                  >
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    Add to Cart
                  </Button>
                  <WhatsAppOrderButton
                    variant="icon"
                    className="h-9 w-9"
                    item={{ id: product.id, name: product.name, price: product.discount_price || product.price }}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
};
