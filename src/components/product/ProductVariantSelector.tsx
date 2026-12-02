import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ProductVariantSelectorProps {
  productId: string;
  basePrice: number;
  baseStock: number;
  onVariantChange: (
    priceAdjustment: number,
    stockOverride: number | null,
    selectedVariants: Record<string, string>,
    sku?: string,
  ) => void;
  onImageChange?: (imageUrl: string) => void;
}

type VariantRow = {
  id: string;
  product_id: string;
  variant_type: string;
  variant_value: string;
  price_adjustment: number | null;
  stock: number | null;
  sku: string | null;
  image_url: string | null;
};

export function ProductVariantSelector({
  productId,
  basePrice,
  baseStock,
  onVariantChange,
  onImageChange,
}: ProductVariantSelectorProps) {
  const [variantRows, setVariantRows] = useState<VariantRow[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Derived: group variant rows by variant_type to build the selector UI
  const variantTypes = Object.entries(
    variantRows.reduce<Record<string, string[]>>((acc, row) => {
      if (!acc[row.variant_type]) acc[row.variant_type] = [];
      if (!acc[row.variant_type].includes(row.variant_value)) {
        acc[row.variant_type].push(row.variant_value);
      }
      return acc;
    }, {})
  );

  useEffect(() => {
    const fetchVariants = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("product_variants")
          .select("id, product_id, variant_type, variant_value, price_adjustment, stock, sku, image_url")
          .eq("product_id", productId);

        if (error) throw error;
        const rows = (data || []) as VariantRow[];
        setVariantRows(rows);

        // Auto-select the first value for each variant type
        if (rows.length > 0) {
          const types: Record<string, string> = {};
          rows.forEach((r) => {
            if (!types[r.variant_type]) {
              types[r.variant_type] = r.variant_value;
            }
          });
          setSelectedVariants(types);
        }
      } catch (err) {
        console.error("Error fetching product variants:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchVariants();
  }, [productId]);

  // Find the matching variant row for a specific type+value
  const findVariantRow = useCallback(
    (type: string, value: string): VariantRow | undefined => {
      return variantRows.find(
        (r) => r.variant_type === type && r.variant_value === value
      );
    },
    [variantRows]
  );

  // Update parent when selection changes
  useEffect(() => {
    if (variantRows.length === 0 || Object.keys(selectedVariants).length === 0) {
      onVariantChange(0, null, {}, undefined);
      return;
    }

    // Sum up price adjustments from all selected variant rows
    let totalPriceAdjustment = 0;
    let minStock: number | null = null;
    let sku: string | undefined;

    Object.entries(selectedVariants).forEach(([type, value]) => {
      const row = findVariantRow(type, value);
      if (row) {
        totalPriceAdjustment += Number(row.price_adjustment) || 0;
        const rowStock = row.stock ?? baseStock;
        minStock = minStock === null ? rowStock : Math.min(minStock, rowStock);
        if (row.sku) sku = row.sku;
      }
    });

    onVariantChange(totalPriceAdjustment, minStock, selectedVariants, sku);
  }, [selectedVariants, variantRows, findVariantRow, baseStock, onVariantChange]);

  // Handle image change when color variant is selected
  useEffect(() => {
    if (!onImageChange) return;
    const colorVariant = selectedVariants["color"] || selectedVariants["Color"];
    if (!colorVariant) return;
    const row = variantRows.find(
      (r) =>
        (r.variant_type === "color" || r.variant_type === "Color") &&
        r.variant_value === colorVariant
    );
    if (row?.image_url) {
      onImageChange(row.image_url);
    }
  }, [selectedVariants, variantRows, onImageChange]);

  if (loading || variantTypes.length === 0) return null;

  const getVariantLabel = (type: string): string => {
    const labels: Record<string, string> = {
      color: "Color",
      storage: "Storage",
      size: "Size",
      ram: "RAM",
    };
    return labels[type.toLowerCase()] || type.charAt(0).toUpperCase() + type.slice(1);
  };

  const isColorVariant = (type: string): boolean => type.toLowerCase() === "color";

  const getColorClass = (colorValue: string): string => {
    const colorMap: Record<string, string> = {
      black: "bg-gray-900",
      white: "bg-white border-gray-300",
      silver: "bg-gray-400",
      gold: "bg-yellow-600",
      "rose gold": "bg-pink-400",
      blue: "bg-blue-500",
      red: "bg-red-500",
      green: "bg-green-500",
      purple: "bg-purple-500",
      pink: "bg-pink-500",
      gray: "bg-gray-500",
      "space gray": "bg-gray-700",
      midnight: "bg-gray-900",
      starlight: "bg-amber-100",
      titanium: "bg-gray-500",
      "natural titanium": "bg-stone-400",
      "blue titanium": "bg-blue-900",
      "white titanium": "bg-stone-200",
      "black titanium": "bg-stone-800",
    };
    return colorMap[colorValue.toLowerCase()] || "bg-muted";
  };

  return (
    <div className="space-y-4">
      {variantTypes.map(([type, values]) => {
        const selectedValue = selectedVariants[type];

        return (
          <div key={type} className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{getVariantLabel(type)}:</span>
              <span className="text-sm text-muted-foreground">{selectedValue || "Select"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {values.map((value) => {
                const row = findVariantRow(type, value);
                const isSelected = selectedValue === value;
                const isAvailable = (row?.stock ?? 0) > 0;

                if (isColorVariant(type)) {
                  return (
                    <button
                      key={`${type}-${value}`}
                      onClick={() =>
                        setSelectedVariants((prev) => ({ ...prev, [type]: value }))
                      }
                      className={cn(
                        "w-10 h-10 rounded-full border-2 transition-all relative",
                        getColorClass(value),
                        isSelected
                          ? "ring-2 ring-primary ring-offset-2"
                          : "hover:ring-1 hover:ring-primary hover:ring-offset-1",
                        !isAvailable && "opacity-50 cursor-not-allowed"
                      )}
                      title={value}
                      disabled={!isAvailable && !isSelected}
                    >
                      {!isAvailable && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-full h-0.5 bg-destructive rotate-45" />
                        </div>
                      )}
                    </button>
                  );
                }

                return (
                  <button
                    key={`${type}-${value}`}
                    onClick={() =>
                      setSelectedVariants((prev) => ({ ...prev, [type]: value }))
                    }
                    disabled={!isAvailable && !isSelected}
                    className={cn(
                      "px-4 py-2 rounded-md border text-sm transition-all",
                      isSelected
                        ? isAvailable
                          ? "border-primary bg-primary/10 text-primary font-medium"
                          : "border-destructive bg-destructive/10 text-destructive font-medium"
                        : "border-border hover:border-primary/50 bg-background",
                      !isAvailable && !isSelected && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span>{value}</span>
                      {row && (row.price_adjustment ?? 0) !== 0 && (
                        <span className="text-xs text-muted-foreground">
                          {(row.price_adjustment ?? 0) > 0 ? "+" : ""}KSh{" "}
                          {(row.price_adjustment ?? 0).toLocaleString()}
                        </span>
                      )}
                      {!isAvailable && isSelected && (
                        <Badge variant="destructive" className="text-xs mt-0.5">
                          Out of Stock
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
