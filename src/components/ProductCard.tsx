import { imageFallback, optimizedImage } from "@/lib/image";
import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";
import { WhatsAppOrderButton } from "@/components/WhatsAppOrderButton";

export type CompactCardProduct = {
  id: string;
  name: string;
  price: number;
  discount_price?: number | null;
  images?: string[] | null;
  brand?: string | null;
  condition?: string | null;
  stock?: number | null;
};

/** Grid used by every product listing: 2 columns on phones, 3 on tablets, 4 on desktop. */
export const PRODUCT_GRID_CLASS = "grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4";

// Compact product card: image, brand, two-line name, price, then Choose options and WhatsApp.
// Printing is priced per specification, so the card sends shoppers to the product page to
// configure and get the correct price instead of quick-adding a base price.
export function ProductCard({
  product,
}: {
  product: CompactCardProduct;
  onAddToCart?: (product: CompactCardProduct) => void;
}) {
  const price = product.discount_price || product.price;
  const outOfStock = product.stock === 0;

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-shadow duration-300 hover:shadow-xl sm:rounded-2xl">
      <Link to={"/products/" + product.id} className="relative block aspect-square overflow-hidden bg-white">
        {product.images?.[0] ? (
          <img
            src={optimizedImage(product.images[0], 480)}
                onError={imageFallback(product.images[0])}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-105 sm:p-3"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl text-muted-foreground">🖨️</div>
        )}
        <ProductConditionBadge className="absolute left-2 top-2 text-[10px]" condition={product.condition} />
        {outOfStock ? (
          <span className="absolute right-2 top-2 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground">
            Sold out
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4">
        <Link to={"/products/" + product.id} className="block">
          <div className="mb-0.5 truncate text-[10px] font-bold uppercase tracking-wider text-primary sm:text-[11px]">
            {product.brand || "Techify"}
          </div>
          <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug transition-colors group-hover:text-primary sm:text-sm">
            {product.name}
          </h3>
        </Link>

        <div className="mt-2 border-t pt-2 sm:mt-3 sm:pt-3">
          <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
            <span className="text-[14px] font-bold leading-tight sm:text-base">From KSh {Number(price).toLocaleString()}</span>
            {product.discount_price ? (
              <span className="text-[11px] text-muted-foreground line-through">
                KSh {Number(product.price).toLocaleString()}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {outOfStock ? (
              <Button
                size="sm"
                disabled
                className="h-8 flex-1 rounded-lg px-2 text-xs sm:h-9 sm:text-sm"
              >
                Sold out
              </Button>
            ) : (
              <Button
                asChild
                size="sm"
                className="h-8 flex-1 rounded-lg px-2 text-xs sm:h-9 sm:text-sm"
              >
                <Link to={"/products/" + product.id} aria-label={"Choose options for " + product.name}>
                  <ShoppingCart className="h-4 w-4 sm:mr-1.5" />
                  <span className="hidden sm:inline">Choose options</span>
                  <span className="ml-1 sm:hidden">Order</span>
                </Link>
              </Button>
            )}
            <WhatsAppOrderButton
              variant="icon"
              className="h-8 w-8 rounded-lg sm:h-9 sm:w-9"
              item={{ id: product.id, name: product.name, price }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
