import { imageFallback, optimizedImage } from "@/lib/image";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Heart, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "@/hooks/useCart";
import { useWishlist } from "@/hooks/useWishlist";
import { toast } from "sonner";
import { SEO } from "@/components/SEO";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";

interface WishlistProduct {
  condition: string | null;
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  images: string[] | null;
  brand: string | null;
  stock: number | null;
}

type WishlistRow = {
  product_id: string;
};

export default function Wishlist() {
  const [products, setProducts] = useState<WishlistProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const { addItem } = useCart();
  const { toggle, wishlistIds } = useWishlist();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchWishlist = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      const { data: wishlistData } = await supabase
        .from("wishlists")
        .select("product_id")
        .eq("user_id", session.user.id);

      if (wishlistData && wishlistData.length > 0) {
        const productIds = (wishlistData as WishlistRow[]).map((row) => row.product_id);
        const { data: productsData } = await supabase
          .from("products")
          .select("id, name, price, discount_price, images, brand, stock, condition")
          .in("id", productIds);
        if (productsData) setProducts(productsData);
      } else {
        setProducts([]);
      }
      setLoading(false);
    };
    fetchWishlist();
  }, [navigate, wishlistIds]);

  const handleRemove = async (productId: string) => {
    await toggle(productId);
    setProducts(prev => prev.filter(p => p.id !== productId));
  };

  const handleAddToCart = (product: WishlistProduct) => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.discount_price || product.price,
      image: product.images?.[0],
    });
    toast.success(`${product.name} added to cart!`);
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="My Wishlist" description="View and manage your saved products." keywords="wishlist, saved products" />
      <Navbar />
      <div className="container mx-auto px-4 py-8 mb-20 md:mb-0">
        <h1 className="text-3xl font-bold mb-8">My Wishlist</h1>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader className="p-0"><div className="aspect-square bg-muted rounded-t-lg" /></CardHeader>
                <CardContent className="p-4 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-6 bg-muted rounded w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-16">
            <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-semibold mb-2">Your wishlist is empty</h2>
            <p className="text-muted-foreground mb-4">Save products you love to buy them later</p>
            <Button asChild><Link to="/products">Browse Products</Link></Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <Card key={product.id} className="group overflow-hidden transition-shadow hover:shadow-lg">
                <CardHeader className="p-0 relative">
                  <Link to={`/products/${product.id}`}>
                    <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-t-lg bg-muted/40">
                      {product.images?.[0] ? (
                        <img
                          src={optimizedImage(product.images[0], 480)} onError={imageFallback(product.images[0])}
                          alt={product.name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="text-4xl text-muted-foreground">📱</div>
                      )}
                      <ProductConditionBadge className="absolute left-2 top-2" condition={product.condition} />
                    </div>
                  </Link>
                  <Button variant="ghost" size="icon" className="absolute top-2 right-2 bg-background/80 hover:bg-background" onClick={() => handleRemove(product.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </CardHeader>
                <CardContent className="p-4">
                  <Link to={`/products/${product.id}`}>
                    <h3 className="font-semibold mb-1 group-hover:text-primary transition-colors">{product.name}</h3>
                  </Link>
                  {product.brand && <p className="text-xs text-muted-foreground mb-2">{product.brand}</p>}
                  <div className="flex items-center gap-2">
                    {product.discount_price ? (
                      <>
                        <span className="text-lg font-bold text-primary">KSh {product.discount_price.toLocaleString()}</span>
                        <span className="text-sm text-muted-foreground line-through">KSh {product.price.toLocaleString()}</span>
                      </>
                    ) : (
                      <span className="text-lg font-bold">KSh {product.price.toLocaleString()}</span>
                    )}
                  </div>
                  {product.stock === 0 && <Badge variant="destructive" className="mt-2">Out of Stock</Badge>}
                </CardContent>
                <CardFooter className="p-4 pt-0">
                  <Button className="w-full" onClick={() => handleAddToCart(product)} disabled={product.stock === 0}>
                    <ShoppingCart className="mr-2 h-4 w-4" />Add to Cart
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
