import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type WishlistRow = {
  product_id: string;
};

export function useWishlist() {
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const loadWishlist = async (nextUserId: string | null) => {
      if (!nextUserId) {
        setUserId(null);
        setWishlistIds(new Set());
        setLoading(false);
        return;
      }

      setUserId(nextUserId);
      const { data } = await supabase
        .from("wishlists")
        .select("product_id")
        .eq("user_id", nextUserId);

      if (data) {
        setWishlistIds(new Set((data as WishlistRow[]).map((row) => row.product_id)));
      }

      setLoading(false);
    };

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      await loadWishlist(session?.user.id ?? null);
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      loadWishlist(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const toggle = useCallback(async (productId: string) => {
    if (!userId) {
      toast.error("Please login to use wishlist");
      return;
    }

    const isInWishlist = wishlistIds.has(productId);
    
    if (isInWishlist) {
      setWishlistIds(prev => { const n = new Set(prev); n.delete(productId); return n; });
      const { error } = await supabase
        .from("wishlists")
        .delete()
        .eq("user_id", userId)
        .eq("product_id", productId);
      if (error) {
        setWishlistIds(prev => new Set(prev).add(productId));
        toast.error("Failed to remove from wishlist");
      } else {
        toast.success("Removed from wishlist");
      }
    } else {
      setWishlistIds(prev => new Set(prev).add(productId));
      const { error } = await supabase
        .from("wishlists")
        .insert({ user_id: userId, product_id: productId });
      if (error) {
        setWishlistIds(prev => { const n = new Set(prev); n.delete(productId); return n; });
        toast.error("Failed to add to wishlist");
      } else {
        toast.success("Added to wishlist");
      }
    }
  }, [userId, wishlistIds]);

  const isWishlisted = useCallback((productId: string) => wishlistIds.has(productId), [wishlistIds]);

  return { toggle, isWishlisted, wishlistIds, loading };
}
