import { imageFallback, optimizedImage } from "@/lib/image";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";

interface QuickViewProduct {
  brand?: string | null;
  condition?: string | null;
  description?: string | null;
  discount_price: number | null;
  images: string[] | null;
  name: string;
  price: number;
  stock: number;
}

interface ProductQuickViewProps {
  product: QuickViewProduct | null;
  open: boolean;
  onClose: () => void;
  onAddToCart: (product: QuickViewProduct, quantity: number) => void;
}

export const ProductQuickView = ({ product, open, onClose, onAddToCart }: ProductQuickViewProps) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  useEffect(() => {
    setQuantity(1);
    setSelectedImage(0);
  }, [open, product?.name]);

  if (!product) return null;

  const images = product.images || [];
  const discount = product.discount_price 
    ? Math.round(((product.price - product.discount_price) / product.price) * 100)
    : 0;

  const handleAddToCart = () => {
    onAddToCart(product, quantity);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="sr-only">Product Quick View</DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-4 top-4"
            onClick={onClose}
            aria-label="Close quick view"
          >
            <X className="h-4 w-4" />
          </Button>
        </DialogHeader>
        
        <div className="grid md:grid-cols-2 gap-6 pt-4">
          {/* Images */}
          <div className="space-y-4">
            <div className="aspect-square bg-muted rounded-lg overflow-hidden">
              {images[selectedImage] ? (
                <img
                  src={optimizedImage(images[selectedImage], 960)} onError={imageFallback(images[selectedImage])}
                  alt={product.name}
                  className="w-full h-full object-cover hover-scale"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <ShoppingCart className="h-16 w-16 text-muted-foreground" />
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {images.map((image: string, index: number) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`aspect-square bg-muted rounded overflow-hidden border-2 transition-all hover-lift ${
                      selectedImage === index ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <img src={optimizedImage(image, 320)} onError={imageFallback(image)} alt={`${product.name} ${index + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-bold mb-2">{product.name}</h2>
              {product.brand && (
                <p className="text-sm text-muted-foreground mb-2">Brand: {product.brand}</p>
              )}
              <ProductConditionBadge condition={product.condition} />
            </div>

            <div className="flex items-baseline gap-2">
              {discount > 0 ? (
                <>
                  <span className="text-3xl font-bold text-primary">
                    KSh {product.discount_price?.toLocaleString()}
                  </span>
                  <span className="text-lg line-through text-muted-foreground">
                    KSh {product.price?.toLocaleString()}
                  </span>
                  <Badge variant="destructive">{discount}% OFF</Badge>
                </>
              ) : (
                <span className="text-3xl font-bold">
                  KSh {product.price?.toLocaleString()}
                </span>
              )}
            </div>

            {product.description && (
              <div>
                <h3 className="font-semibold mb-2">Description</h3>
                <p className="text-muted-foreground">{product.description}</p>
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="font-semibold">Stock:</span>
              {product.stock > 0 ? (
                <Badge variant="outline" className="bg-green-500/10 text-green-700 dark:text-green-400">
                  {product.stock} in stock
                </Badge>
              ) : (
                <Badge variant="destructive">Out of stock</Badge>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center border rounded-lg">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  -
                </Button>
                <span className="px-4 font-semibold">{quantity}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity(Math.min(product.stock || 1, quantity + 1))}
                  disabled={quantity >= (product.stock || 1)}
                >
                  +
                </Button>
              </div>
              <Button
                className="flex-1 hover-pulse"
                disabled={!product.stock || product.stock === 0}
                onClick={handleAddToCart}
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                Add to Cart
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
