// lib/types.ts

export type Variant = {
  id?: string;
  type: "color" | "ram" | "storage" | string;
  value: string;
  price_adjustment: number;
  stock: number;
};

export type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  discount_price: number | null;
  images: string[];
  featured: boolean;
  specifications: Record<string, string>;
  variants: Variant[];
  category_id: string | null; // 👈 UUID reference
  brand_id: string | null; // 👈 UUID reference (NOT 'brand')
  created_at: string;
  updated_at: string;
};
