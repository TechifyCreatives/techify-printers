export interface Database {
  public: {
    Tables: {
      variant_attributes: {
        Row: {
          id: string;
          product_id: string;
          name: string;
          options: { value: string; price_modifier: number }[];
          created_at: string;
        };
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          variant_type: string;
          variant_value: string;
          stock: number;
          price_adjustment: number | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
      };
    };
  };
}
