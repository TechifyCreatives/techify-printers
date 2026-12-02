import { create } from "zustand";
import { persist } from "zustand/middleware";

export const CART_ADDED_EVENT = "techify:cart-added";

export type CartAddedDetail = {
  name: string;
  price: number;
  image?: string;
  quantity: number;
};

export interface CartItem {
  id: string; // Product ID
  sku?: string; // Variant SKU (if applicable)
  name: string; // Display name
  price: number; // Final price (after modifiers/overrides)
  quantity: number;
  image?: string;
  variantAttributes?: Record<string, string>; // e.g., {color: "Black", storage: "256GB"}
}

export function getVariantSignature(
  variantAttributes?: Record<string, string>,
) {
  return Object.entries(variantAttributes || {})
    .filter(([, value]) => Boolean(value))
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}:${value}`)
    .join("|");
}

export function getCartItemKey(
  item: Pick<CartItem, "id" | "sku" | "variantAttributes">,
) {
  return [
    item.id,
    item.sku || "",
    getVariantSignature(item.variantAttributes),
  ].join("::");
}

export function formatVariantAttributes(
  variantAttributes?: Record<string, string>,
) {
  return Object.entries(variantAttributes || {})
    .filter(([, value]) => Boolean(value))
    .sort(([left], [right]) => left.localeCompare(right))
    .map(
      ([key, value]) =>
        `${key.charAt(0).toUpperCase()}${key.slice(1)}: ${value}`,
    );
}

interface CartStore {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity"> & { quantity?: number }) => void;
  removeItem: (
    id: string,
    sku?: string,
    variantAttributes?: Record<string, string>,
  ) => void;
  updateQuantity: (
    id: string,
    quantity: number,
    sku?: string,
    variantAttributes?: Record<string, string>,
  ) => void;
  clearCart: () => void;
  total: () => number;
  getCartItem: (
    id: string,
    sku?: string,
    variantAttributes?: Record<string, string>,
  ) => CartItem | undefined;
}

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        const items = get().items;
        const cartKey = getCartItemKey(item);
        const existingItem = items.find((i) => getCartItemKey(i) === cartKey);
        const quantityToAdd = item.quantity || 1;

        // Tell the "Added to cart" popup what was just added
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent(CART_ADDED_EVENT, {
              detail: {
                name: item.name,
                price: item.price,
                image: item.image,
                quantity: quantityToAdd,
              },
            }),
          );
        }

        if (existingItem) {
          set({
            items: items.map((i) =>
              getCartItemKey(i) === cartKey
                ? { ...i, quantity: i.quantity + quantityToAdd }
                : i,
            ),
          });
        } else {
          set({
            items: [
              ...items,
              {
                ...item,
                quantity: quantityToAdd,
                // Ensure variantAttributes is included if sku is present
                variantAttributes: item.variantAttributes || undefined,
              },
            ],
          });
        }
      },

      removeItem: (id, sku, variantAttributes) => {
        const cartKey = getCartItemKey({ id, sku, variantAttributes });
        set({
          items: get().items.filter((i) => getCartItemKey(i) !== cartKey),
        });
      },

      updateQuantity: (id, quantity, sku, variantAttributes) => {
        const cartKey = getCartItemKey({ id, sku, variantAttributes });

        if (quantity === 0) {
          get().removeItem(id, sku, variantAttributes);
        } else {
          set({
            items: get().items.map((i) =>
              getCartItemKey(i) === cartKey ? { ...i, quantity } : i,
            ),
          });
        }
      },

      clearCart: () => set({ items: [] }),

      total: () => {
        return get().items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0,
        );
      },

      getCartItem: (id, sku, variantAttributes) => {
        const cartKey = getCartItemKey({ id, sku, variantAttributes });
        return get().items.find((i) => getCartItemKey(i) === cartKey);
      },
    }),
    {
      name: "cart-storage",
    },
  ),
);
