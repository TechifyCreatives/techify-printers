import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, ShoppingCart } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";

interface Product {
  condition: string | null;
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  images: string[] | null;
}

interface FrequentlyBoughtTogetherProps {
  productId: string;
  currentProduct: Product;
  categoryId: string | null;
}

export function FrequentlyBoughtTogether({
  productId,
  currentProduct,
  categoryId,
}: FrequentlyBoughtTogetherProps) {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRelatedProducts = async () => {
      setLoading(true);

      // First try to get from frequently_bought_together table
      const { data: fbtData } = await supabase
        .from("frequently_bought_together")
        .select("related_product_id")
        .eq("product_id", productId)
        .order("purchase_count", { ascending: false })
        .limit(2);

      let relatedProductIds = fbtData?.map((r) => r.related_product_id) || [];

      // If no FBT data, get random products from same category
      if (relatedProductIds.length < 2 && categoryId) {
        const { data: categoryProducts } = await supabase
          .from("products")
          .select("id")
          .eq("category_id", categoryId)
          .neq("id", productId)
          .limit(2 - relatedProductIds.length);

        if (categoryProducts) {
          relatedProductIds = [
            ...relatedProductIds,
            ...categoryProducts.map((p) => p.id),
          ];
        }
      }

      // If still not enough, get any random products
      if (relatedProductIds.length < 2) {
        const { data: randomProducts } = await supabase
          .from("products")
          .select("id")
          .neq("id", productId)
          .not("id", "in", `(${relatedProductIds.join(",") || "''"})`)
          .limit(2 - relatedProductIds.length);

        if (randomProducts) {
          relatedProductIds = [
            ...relatedProductIds,
            ...randomProducts.map((p) => p.id),
          ];
        }
      }

      // Fetch full product details
      if (relatedProductIds.length > 0) {
        const { data: productsData } = await supabase
          .from("products")
          .select("id, name, price, discount_price, images, condition")
          .in("id", relatedProductIds);

        if (productsData) {
          setProducts(productsData as Product[]);
          // Auto-select all products
          setSelectedProducts(
            new Set([currentProduct.id, ...productsData.map((p) => p.id)])
          );
        }
      }

      setLoading(false);
    };

    fetchRelatedProducts();
  }, [productId, categoryId, currentProduct.id]);

  if (loading || products.length === 0) {
    return null;
  }

  const allProducts = [currentProduct, ...products];
  const selectedList = allProducts.filter((p) => selectedProducts.has(p.id));
  const totalPrice = selectedList.reduce(
    (sum, p) => sum + (p.discount_price ?? p.price),
    0
  );

  const toggleProduct = (id: string) => {
    setSelectedProducts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleAddAllToCart = () => {
    selectedList.forEach((product) => {
      addItem({
        id: product.id,
        name: product.name,
        price: product.discount_price ?? product.price,
        image: product.images?.[0],
      });
    });
    toast.success(`${selectedList.length} items added to cart!`);
  };

  return (
    <Card className="p-6 mb-8">
      <h2 className="text-xl font-semibold mb-4">Frequently Bought Together</h2>
      
      <div className="flex flex-wrap items-center gap-4 mb-6">
        {allProducts.map((product, index) => (
          <div key={product.id} className="flex items-center gap-4">
            <div className="flex flex-col items-center">
              <div
                className="relative w-24 h-24 bg-muted rounded-lg border p-2 cursor-pointer hover:border-primary transition-colors"
                onClick={() => {
                  if (product.id !== currentProduct.id) {
                    navigate(`/products/${product.id}`);
                  }
                }}
              >
                {product.images?.[0] ? (
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-2xl">
                    📱
                  </div>
                )}
                <ProductConditionBadge className="absolute left-1 top-1" condition={product.condition} />
              </div>
              <div className="flex items-center gap-2 mt-2">
                <Checkbox
                  id={`fbt-${product.id}`}
                  checked={selectedProducts.has(product.id)}
                  onCheckedChange={() => toggleProduct(product.id)}
                />
                <label
                  htmlFor={`fbt-${product.id}`}
                  className="text-xs cursor-pointer"
                >
                  {product.id === currentProduct.id ? "This item" : "Add"}
                </label>
              </div>
            </div>
            {index < allProducts.length - 1 && (
              <Plus className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Total price for {selectedList.length} items:
          </p>
          <p className="text-2xl font-bold">KSh {totalPrice.toLocaleString()}</p>
        </div>
        <Button
          onClick={handleAddAllToCart}
          disabled={selectedList.length === 0}
          className="w-full sm:w-auto"
        >
          <ShoppingCart className="h-4 w-4 mr-2" />
          Add {selectedList.length} to Cart
        </Button>
      </div>

      {/* Product Names */}
      <div className="mt-4 space-y-1">
        {allProducts.map((product) => (
          <div key={product.id} className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={selectedProducts.has(product.id)}
              onCheckedChange={() => toggleProduct(product.id)}
            />
            <button
              onClick={() => navigate(`/products/${product.id}`)}
              className="text-primary hover:underline text-left"
            >
              {product.name}
            </button>
            <span className="text-muted-foreground">
              KSh {(product.discount_price ?? product.price).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
