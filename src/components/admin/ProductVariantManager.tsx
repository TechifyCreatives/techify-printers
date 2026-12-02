/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

// Updated interface with required 'name' field
interface Variant {
  id: string;
  product_id: string;
  variant_type: string;
  variant_value: string;
  name: string; // Required by DB constraint
  price_adjustment: number;
  stock: number;
  sku: string | null;
  image_url: string | null;
  created_at?: string; // Optional since not used in UI
}

interface ProductVariantManagerProps {
  productId: string;
  productName: string;
}

const VARIANT_TYPES = [
  { value: "color", label: "Color" },
  { value: "storage", label: "Storage" },
  { value: "size", label: "Size" },
  { value: "ram", label: "RAM" },
  { value: "model", label: "Model" },
];

export function ProductVariantManager({
  productId,
  productName,
}: ProductVariantManagerProps) {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    variant_type: "color",
    variant_value: "",
    name: "",
    price_adjustment: 0,
    stock: 0,
    sku: "",
    image_url: "",
  });

  // FIXED: useCallback with proper dependencies + type-safe data handling
  const fetchVariants = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("product_variants")
      .select("*")
      .eq("product_id", productId)
      .order("variant_type", { ascending: true });

    if (error) {
      console.error("Error fetching variants:", error);
      toast.error("Failed to load variants");
      setVariants([]);
    } else {
      // Type-safe conversion: Ensure all required fields exist
      const safeVariants = (data || []).map((item: any) => ({
        ...item,
        // Guarantee name exists (DB constraint ensures this)
        name: item.name || item.variant_value || "Unnamed Variant",
        // Normalize nullable fields
        sku: item.sku || null,
        image_url: item.image_url || null,
      })) as Variant[];

      setVariants(safeVariants);
    }
    setLoading(false);
  }, [productId]); // Only depends on productId (supabase/toast are stable)

  // FIXED: useEffect with correct dependency
  useEffect(() => {
    fetchVariants();
  }, [fetchVariants]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedValue = formData.variant_value.trim();
    const trimmedName = formData.name.trim();

    if (!trimmedValue) {
      toast.error("Variant value is required");
      return;
    }

    if (!trimmedName) {
      toast.error("Variant name is required");
      return;
    }

    const variantData = {
      product_id: productId,
      variant_type: formData.variant_type,
      variant_value: trimmedValue,
      name: trimmedName, // Critical: satisfies DB NOT NULL constraint
      price_adjustment: Number(formData.price_adjustment) || 0,
      stock: Number(formData.stock) || 0,
      sku: formData.sku.trim() || null,
      image_url: formData.image_url.trim() || null,
    };

    let error;
    if (editId) {
      ({ error } = await supabase
        .from("product_variants")
        .update(variantData)
        .eq("id", editId));
    } else {
      ({ error } = await supabase
        .from("product_variants")
        .insert([variantData]));
    }

    if (error) {
      console.error("Save error:", error);
      if (error.message.includes("duplicate")) {
        toast.error("This variant already exists");
      } else {
        toast.error("Failed to save variant");
      }
    } else {
      toast.success(editId ? "Variant updated" : "Variant added");
      setOpen(false);
      resetForm();
      fetchVariants();
    }
  };

  const handleEdit = (variant: Variant) => {
    setEditId(variant.id);
    setFormData({
      variant_type: variant.variant_type,
      variant_value: variant.variant_value,
      name: variant.name,
      price_adjustment: variant.price_adjustment || 0,
      stock: variant.stock || 0,
      sku: variant.sku || "",
      image_url: variant.image_url || "",
    });
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this variant?")) return;

    const { error } = await supabase
      .from("product_variants")
      .delete()
      .eq("id", id);
    if (error) {
      toast.error("Failed to delete variant");
    } else {
      toast.success("Variant deleted");
      fetchVariants();
    }
  };

  const resetForm = () => {
    setFormData({
      variant_type: "color",
      variant_value: "",
      name: "",
      price_adjustment: 0,
      stock: 0,
      sku: "",
      image_url: "",
    });
    setEditId(null);
  };

  const groupedVariants = variants.reduce(
    (acc, variant) => {
      if (!acc[variant.variant_type]) {
        acc[variant.variant_type] = [];
      }
      acc[variant.variant_type].push(variant);
      return acc;
    },
    {} as Record<string, Variant[]>,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Product Variants</h3>
          <p className="text-sm text-muted-foreground">
            Manage color, size, storage options for {productName}
          </p>
        </div>
        <Dialog
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (!o) resetForm();
          }}
        >
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Add Variant
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editId ? "Edit" : "Add"} Variant</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Variant Type</Label>
                  <Select
                    value={formData.variant_type}
                    onValueChange={(val) =>
                      setFormData((prev) => ({ ...prev, variant_type: val }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VARIANT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Variant Value *</Label>
                  <Input
                    value={formData.variant_value}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        variant_value: e.target.value,
                      }))
                    }
                    placeholder="e.g. Black, 256GB, Large"
                    required
                  />
                </div>
              </div>

              <div>
                <Label>Variant Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Midnight Black, 256GB Storage"
                  required
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Display name shown to customers
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Price Adjustment (KSh)</Label>
                  <Input
                    type="number"
                    value={formData.price_adjustment}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        price_adjustment: Number(e.target.value),
                      }))
                    }
                    placeholder="0 for no change"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Positive or negative values
                  </p>
                </div>
                <div>
                  <Label>Stock</Label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.stock}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        stock: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>

              <div>
                <Label>SKU (Optional)</Label>
                <Input
                  value={formData.sku}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, sku: e.target.value }))
                  }
                  placeholder="e.g. IPHONE-16-PRO-256-BLK"
                />
              </div>

              <div>
                <Label>Variant Image URL (Optional)</Label>
                <Input
                  value={formData.image_url}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      image_url: e.target.value,
                    }))
                  }
                  placeholder="https://..."
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" className="flex-1">
                  {editId ? "Update" : "Add"} Variant
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">
          Loading variants...
        </div>
      ) : variants.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground border rounded-lg">
          No variants added yet. Add color, size, or storage options.
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedVariants).map(([type, typeVariants]) => (
            <div key={type} className="border rounded-lg overflow-hidden">
              <div className="bg-muted px-4 py-2 font-medium capitalize">
                {type} Variants ({typeVariants.length})
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Value</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="text-right">Price Adj.</TableHead>
                    <TableHead className="text-center">Stock</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {typeVariants.map((variant) => (
                    <TableRow key={variant.id}>
                      <TableCell className="font-medium">
                        {variant.variant_value}
                      </TableCell>
                      <TableCell>{variant.name}</TableCell>
                      <TableCell className="text-right">
                        {variant.price_adjustment > 0 ? (
                          <span className="text-primary">
                            +KSh {variant.price_adjustment.toLocaleString()}
                          </span>
                        ) : variant.price_adjustment < 0 ? (
                          <span className="text-destructive">
                            -KSh{" "}
                            {Math.abs(
                              variant.price_adjustment,
                            ).toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={
                            variant.stock > 10
                              ? "default"
                              : variant.stock > 0
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {variant.stock}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {variant.sku || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(variant)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(variant.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
