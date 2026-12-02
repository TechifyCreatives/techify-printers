import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  Trash2,
  Loader2,
  Tag,
  Package,
  Edit2,
  Check,
  X,
} from "lucide-react";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

type VariantRow = {
  id: string;
  product_id: string;
  variant_type: string;
  variant_value: string;
  price_adjustment: number | null;
  stock: number | null;
  sku: string | null;
  image_url: string | null;
  created_at: string | null;
};

const VARIANT_TYPE_TEMPLATES: Record<string, string[]> = {
  Color: ["Black", "White", "Silver", "Gold", "Blue", "Red", "Green", "Rose Gold", "Space Gray"],
  RAM: ["2GB", "4GB", "6GB", "8GB", "12GB", "16GB", "32GB", "64GB"],
  Storage: ["32GB", "64GB", "128GB", "256GB", "512GB", "1TB", "2TB"],
  Size: ["S", "M", "L", "XL", "XXL", "13-inch", "14-inch", "15-inch", "16-inch", "17-inch"],
};

// ─── Component ────────────────────────────────────────────────────────────────

interface ProductVariantManagerProps {
  productId: string;
  productName: string;
  basePrice?: number;
}

export function ProductVariantManager({
  productId,
  productName,
  basePrice,
}: ProductVariantManagerProps) {
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // New variant form
  const [formOpen, setFormOpen] = useState(false);
  const [newType, setNewType] = useState("");
  const [customType, setCustomType] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newPriceAdj, setNewPriceAdj] = useState(0);
  const [newStock, setNewStock] = useState(0);
  const [newSku, setNewSku] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    price_adjustment: number;
    stock: number;
    sku: string;
    image_url: string;
  }>({ price_adjustment: 0, stock: 0, sku: "", image_url: "" });

  // Delete confirmation
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchVariants = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("product_variants")
        .select("*")
        .eq("product_id", productId)
        .order("variant_type", { ascending: true })
        .order("variant_value", { ascending: true });

      if (error) throw error;
      setVariants((data || []) as VariantRow[]);
    } catch (err) {
      console.error("Error fetching variants:", err);
      toast.error("Failed to load variants");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchVariants();
  }, [fetchVariants]);

  // Group variants by type for display
  const groupedVariants = variants.reduce<Record<string, VariantRow[]>>((acc, v) => {
    if (!acc[v.variant_type]) acc[v.variant_type] = [];
    acc[v.variant_type].push(v);
    return acc;
  }, {});

  const effectiveType = newType === "__custom" ? customType.trim() : newType;

  const generateSku = () => {
    const prefix = productName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 4);
    const typePart = effectiveType.slice(0, 3).toUpperCase();
    const valuePart = newValue.replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${typePart}-${valuePart}-${rand}`;
  };

  const handleAddVariant = async () => {
    if (!effectiveType) {
      toast.error("Variant type is required");
      return;
    }
    if (!newValue.trim()) {
      toast.error("Variant value is required");
      return;
    }

    // Check for duplicates
    const exists = variants.some(
      (v) => v.variant_type.toLowerCase() === effectiveType.toLowerCase() &&
        v.variant_value.toLowerCase() === newValue.trim().toLowerCase()
    );
    if (exists) {
      toast.error(`"${effectiveType}: ${newValue}" already exists`);
      return;
    }

    setSaving(true);
    try {
      const sku = newSku.trim() || generateSku();
      const { error } = await supabase.from("product_variants").insert({
        product_id: productId,
        variant_type: effectiveType,
        variant_value: newValue.trim(),
        price_adjustment: newPriceAdj || 0,
        stock: newStock || 0,
        sku,
        image_url: newImageUrl.trim() || null,
      });

      if (error) throw error;
      toast.success(`Added ${effectiveType}: ${newValue}`);
      resetForm();
      fetchVariants();
    } catch (err) {
      console.error(err);
      toast.error("Failed to add variant");
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setFormOpen(false);
    setNewType("");
    setCustomType("");
    setNewValue("");
    setNewPriceAdj(0);
    setNewStock(0);
    setNewSku("");
    setNewImageUrl("");
  };

  const handleEdit = (variant: VariantRow) => {
    setEditingId(variant.id);
    setEditForm({
      price_adjustment: variant.price_adjustment || 0,
      stock: variant.stock || 0,
      sku: variant.sku || "",
      image_url: variant.image_url || "",
    });
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("product_variants")
        .update({
          price_adjustment: editForm.price_adjustment,
          stock: editForm.stock,
          sku: editForm.sku || null,
          image_url: editForm.image_url || null,
        })
        .eq("id", editingId);

      if (error) throw error;
      toast.success("Variant updated");
      setEditingId(null);
      fetchVariants();
    } catch (err) {
      console.error(err);
      toast.error("Failed to update variant");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("product_variants")
        .delete()
        .eq("id", deleteId);

      if (error) throw error;
      toast.success("Variant deleted");
      setDeleteId(null);
      fetchVariants();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete variant");
    } finally {
      setSaving(false);
    }
  };

  const templateValues = effectiveType && VARIANT_TYPE_TEMPLATES[effectiveType]
    ? VARIANT_TYPE_TEMPLATES[effectiveType]
    : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading variants...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Product Variants</h3>
          <p className="text-sm text-muted-foreground">
            {variants.length} variant{variants.length !== 1 ? "s" : ""} configured
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} size="sm">
          <Plus className="h-4 w-4 mr-1" /> Add Variant
        </Button>
      </div>

      {/* Add Variant Form */}
      {formOpen && (
        <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
          <h4 className="font-medium">New Variant</h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Variant Type</Label>
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(VARIANT_TYPE_TEMPLATES).map((type) => (
                    <SelectItem key={type} value={type}>{type}</SelectItem>
                  ))}
                  <SelectItem value="__custom">Custom...</SelectItem>
                </SelectContent>
              </Select>
              {newType === "__custom" && (
                <Input
                  placeholder="Enter custom type name"
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value)}
                />
              )}
            </div>

            <div className="space-y-2">
              <Label>Value</Label>
              {templateValues.length > 0 ? (
                <Select value={newValue} onValueChange={setNewValue}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select value..." />
                  </SelectTrigger>
                  <SelectContent>
                    {templateValues.map((v) => (
                      <SelectItem key={v} value={v}>{v}</SelectItem>
                    ))}
                    <SelectItem value="__custom_val">Custom...</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder="e.g. Black, 128GB, 8GB"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                />
              )}
              {newValue === "__custom_val" && (
                <Input
                  placeholder="Enter custom value"
                  value=""
                  onChange={(e) => setNewValue(e.target.value)}
                />
              )}
            </div>

            <div className="space-y-2">
              <Label>Price Adjustment (KSh)</Label>
              <Input
                type="number"
                value={newPriceAdj}
                onChange={(e) => setNewPriceAdj(Number(e.target.value) || 0)}
                placeholder="0 for no change, +/- for adjustment"
              />
              <p className="text-xs text-muted-foreground">
                {basePrice ? `Base: KSh ${basePrice.toLocaleString()} → Final: KSh ${(basePrice + newPriceAdj).toLocaleString()}` : "Set relative to base price"}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Stock</Label>
              <Input
                type="number"
                value={newStock}
                onChange={(e) => setNewStock(Number(e.target.value) || 0)}
                min={0}
              />
            </div>

            <div className="space-y-2">
              <Label>SKU (auto-generated if empty)</Label>
              <Input
                value={newSku}
                onChange={(e) => setNewSku(e.target.value)}
                placeholder="Auto-generated"
              />
            </div>

            <div className="space-y-2">
              <Label>Image URL (optional)</Label>
              <Input
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={resetForm}>Cancel</Button>
            <Button size="sm" onClick={handleAddVariant} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Add Variant
            </Button>
          </div>
        </div>
      )}

      {/* Variants List grouped by type */}
      {Object.keys(groupedVariants).length === 0 ? (
        <div className="text-center py-8 border rounded-lg bg-muted/20">
          <Package className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
          <p className="text-muted-foreground">No variants configured yet</p>
          <p className="text-sm text-muted-foreground">Add color, RAM, storage, or size variants for this product</p>
        </div>
      ) : (
        Object.entries(groupedVariants).map(([type, rows]) => (
          <div key={type} className="border rounded-lg overflow-hidden">
            <div className="bg-muted/50 px-4 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-primary" />
                <span className="font-medium">{type}</span>
                <Badge variant="secondary" className="text-xs">{rows.length} options</Badge>
              </div>
            </div>

            <div className="divide-y">
              {rows.map((variant) => (
                <div key={variant.id} className="px-4 py-3 flex items-center justify-between gap-4">
                  {editingId === variant.id ? (
                    // Inline edit mode
                    <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <Label className="text-xs">Value</Label>
                        <p className="text-sm font-medium">{variant.variant_value}</p>
                      </div>
                      <div>
                        <Label className="text-xs">Price Adj.</Label>
                        <Input
                          type="number"
                          value={editForm.price_adjustment}
                          onChange={(e) => setEditForm({ ...editForm, price_adjustment: Number(e.target.value) || 0 })}
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Stock</Label>
                        <Input
                          type="number"
                          value={editForm.stock}
                          onChange={(e) => setEditForm({ ...editForm, stock: Number(e.target.value) || 0 })}
                          className="h-8 text-sm"
                          min={0}
                        />
                      </div>
                      <div className="flex items-end gap-1">
                        <Button size="sm" variant="ghost" onClick={handleSaveEdit} disabled={saving}>
                          <Check className="h-4 w-4 text-green-600" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                          <X className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    // Display mode
                    <>
                      <div className="flex-1 flex items-center gap-4 flex-wrap">
                        <span className="font-medium min-w-[80px]">{variant.variant_value}</span>
                        {variant.sku && (
                          <span className="text-xs text-muted-foreground">SKU: {variant.sku}</span>
                        )}
                        <Badge variant={variant.price_adjustment ? "default" : "secondary"} className="text-xs">
                          {(variant.price_adjustment || 0) >= 0 ? "+" : ""}KSh {(variant.price_adjustment || 0).toLocaleString()}
                        </Badge>
                        <Badge variant={(variant.stock || 0) > 0 ? "secondary" : "destructive"} className="text-xs">
                          Stock: {variant.stock || 0}
                        </Badge>
                      </div>
                      <div className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => handleEdit(variant)}>
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setDeleteId(variant.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Variant</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this variant? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
