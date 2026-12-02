import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCT_GRID_CLASS, ProductCard } from "@/components/ProductCard";
import { useCart } from "@/hooks/useCart";

interface Product {
  condition: string | null;
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  images: string[] | null;
  brand: string | null;
}

interface CustomersAlsoViewedProps {
  productId: string;
  categoryId: string | null;
  brand: string | null;
}

export function CustomersAlsoViewed({
  productId,
  categoryId,
  brand,
}: CustomersAlsoViewedProps) {
  const addItem = useCart((state) => state.addItem);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);

      // Get products from same brand first, then same category
      let query = supabase
        .from("products")
        .select("id, name, price, discount_price, images, brand, condition")
        .neq("id", productId)
        .limit(12);

      if (brand) {
        query = query.eq("brand", brand);
      } else if (categoryId) {
        query = query.eq("category_id", categoryId);
      }

      const { data: brandProducts } = await query;

      let allProducts = brandProducts || [];

      // If not enough products from brand, get from category
      if (allProducts.length < 6 && categoryId && brand) {
        const { data: categoryProducts } = await supabase
          .from("products")
          .select("id, name, price, discount_price, images, brand, condition")
          .eq("category_id", categoryId)
          .neq("id", productId)
          .not("id", "in", `(${allProducts.map((p) => p.id).join(",") || "''"})`)
          .limit(12 - allProducts.length);

        if (categoryProducts) {
          allProducts = [...allProducts, ...categoryProducts];
        }
      }

      // If still not enough, get random products
      if (allProducts.length < 6) {
        const existingIds = allProducts.map((p) => p.id);
        const { data: randomProducts } = await supabase
          .from("products")
          .select("id, name, price, discount_price, images, brand, condition")
          .neq("id", productId)
          .not("id", "in", `(${existingIds.join(",") || "''"})`)
          .limit(12 - allProducts.length);

        if (randomProducts) {
          allProducts = [...allProducts, ...randomProducts];
        }
      }

      setProducts(allProducts as Product[]);
      setLoading(false);
    };

    fetchProducts();
  }, [productId, categoryId, brand]);

  if (loading || products.length === 0) {
    return null;
  }

  return (
    <div className="mb-8">
      <h2 className="mb-4 text-xl font-semibold">Customers who viewed this also viewed</h2>
      <div className={PRODUCT_GRID_CLASS}>
        {products.slice(0, 8).map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onAddToCart={(item) =>
              addItem({ id: item.id, name: item.name, price: item.discount_price || item.price, image: item.images?.[0] })
            }
          />
        ))}
      </div>
    </div>
  );
}
