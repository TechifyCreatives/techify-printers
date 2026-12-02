/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  ImageIcon,
  PlusCircle,
  MinusCircle,
  Upload,
  Loader2,
  Filter,
  Download,
  Eye,
  Copy,
  CheckCircle2,
  AlertCircle,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { ExcelProductImport } from "@/components/admin/ExcelProductImport";
import { ProductVariantManager } from "@/components/admin/ProductVariantManager";

// TypeScript Interfaces
interface Category {
  id: string;
  name: string;
}

interface Specification {
  key: string;
  value: string;
}

interface DBProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number | null;
  discount_price: number | null;
  images: string[] | null;
  featured: boolean | null;
  category_id: string | null;
  brand: string | null;
  created_at: string | null;
  updated_at: string | null;
  model_name?: string | null;
  key_features?: string[] | null;
  specifications?: Record<string, string> | null;
  condition?: string | null;
  color?: string | null;
  warranty_info?: string | null;
  sku?: string | null;
  tags?: string[] | null;
}

interface FormProduct {
  name: string;
  description: string;
  price: number;
  stock: number;
  brand: string;
  category_id: string;
  discount_price: number | null;
  images: string[];
  featured: boolean;
  condition: "new" | "refurbished";
  model_name: string;
  color: string;
  warranty_info: string;
  key_features: string[];
  specifications: Specification[];
  sku: string;
  tags: string[];
}

// Constants
const MAX_IMAGES = 6;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const IMAGE_ACCEPT_TYPES = "image/png, image/jpeg, image/jpg, image/webp";

export default function AdminProducts() {
  // State Management
  const [products, setProducts] = useState<DBProduct[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<DBProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [existingBrands, setExistingBrands] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageUploadProgress, setImageUploadProgress] = useState(0);

  // Dialog States
  const [isAddEditDialogOpen, setIsAddEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

  // Selected Items
  const [productToEdit, setProductToEdit] = useState<DBProduct | null>(null);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [productToPreview, setProductToPreview] = useState<DBProduct | null>(
    null,
  );

  // Form State
  const [formData, setFormData] = useState<FormProduct>({
    name: "",
    description: "",
    price: 0,
    stock: 0,
    brand: "",
    category_id: "",
    discount_price: null,
    images: [],
    featured: false,
    condition: "new",
    model_name: "",
    color: "",
    warranty_info: "",
    key_features: [""],
    specifications: [{ key: "", value: "" }],
    sku: "",
    tags: [],
  });

  // Image Management
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStock, setFilterStock] = useState("all");

  // Refs for cleanup
  const isMounted = useRef(true);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  // ====== HELPER FUNCTIONS (Declared BEFORE useEffects to avoid hoisting issues) ======

  // Get category name helper
  const getCategoryName = useCallback(
    (categoryId: string | null): string => {
      if (!categoryId) return "N/A";
      const category = categories.find((c) => c.id === categoryId);
      return category?.name || "N/A";
    },
    [categories],
  );

  // Generate unique SKU
  const generateSKU = useCallback((): string => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `PRD-${timestamp}-${random}`;
  }, []);

  // Apply filters to products - DECLARED BEFORE useEffect THAT USES IT
  const applyFilters = useCallback(() => {
    let filtered = [...products];

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.brand?.toLowerCase().includes(query) ||
          p.sku?.toLowerCase().includes(query),
      );
    }

    // Category filter
    if (filterCategory !== "all") {
      filtered = filtered.filter((p) => p.category_id === filterCategory);
    }

    // Stock filter
    if (filterStock !== "all") {
      filtered = filtered.filter((p) => {
        const stock = p.stock || 0;
        switch (filterStock) {
          case "in-stock":
            return stock > 0;
          case "low-stock":
            return stock > 0 && stock <= 10;
          case "out-of-stock":
            return stock === 0;
          default:
            return true;
        }
      });
    }

    if (isMounted.current) {
      setFilteredProducts(filtered);
    }
  }, [searchQuery, filterCategory, filterStock, products]);

  // Initial Data Fetch - Now safe to use applyFilters later
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        await Promise.all([fetchProducts(), fetchCategories()]);
      } catch (error) {
        console.error("Error fetching initial data:", error);
        toast.error("Failed to load data");
      } finally {
        if (isMounted.current) {
          setIsLoading(false);
        }
      }
    };
    fetchData();
  }, []);

  // Apply Filters whenever dependencies change - applyFilters is now declared
  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  // ====== DATA FETCHING FUNCTIONS ======

  // Fetch products with error handling
  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const typedData = (data || []) as DBProduct[];
      if (isMounted.current) {
        setProducts(typedData);
        setFilteredProducts(typedData);

        // Extract unique brands
        const brands = Array.from(
          new Set(
            typedData
              .map((p) => p.brand)
              .filter((b): b is string => Boolean(b)),
          ),
        );
        setExistingBrands(brands);
      }
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("Failed to fetch products");
      throw error;
    }
  };

  // Fetch categories with error handling
  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .order("name");

      if (error) throw error;

      if (isMounted.current) {
        setCategories((data || []) as Category[]);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
      toast.error("Failed to fetch categories");
      throw error;
    }
  };

  // ====== IMAGE MANAGEMENT ======

  // Handle image file selection
  const handleImageChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      const currentImageCount =
        imageFiles.length + (productToEdit?.images?.length || 0);

      if (currentImageCount + files.length > MAX_IMAGES) {
        toast.error(`Maximum ${MAX_IMAGES} images allowed per product`);
        return;
      }

      // Validate files
      const validFiles: File[] = [];
      files.forEach((file) => {
        const isValidType = file.type.startsWith("image/");
        const isValidSize = file.size <= MAX_IMAGE_SIZE;

        if (!isValidType) {
          toast.error(`${file.name} is not a valid image file`);
          return;
        }

        if (!isValidSize) {
          toast.error(`${file.name} exceeds 5MB size limit`);
          return;
        }

        validFiles.push(file);
      });

      if (validFiles.length === 0) return;

      setImageFiles((prev) => [...prev, ...validFiles]);

      // Generate previews
      validFiles.forEach((file) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (isMounted.current) {
            setImagePreviews((prev) => [...prev, reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });

      // Reset input
      e.target.value = "";
    },
    [imageFiles.length, productToEdit],
  );

  // Remove uploaded image file
  const removeImageFile = useCallback((index: number) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Remove existing image from product
  const removeExistingImage = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  }, []);

  // Upload images to Supabase Storage
  const uploadImages = async (): Promise<string[]> => {
    if (imageFiles.length === 0) return [];

    const uploadedUrls: string[] = [];
    const totalFiles = imageFiles.length;

    try {
      for (let i = 0; i < totalFiles; i++) {
        const file = imageFiles[i];
        const fileExt = file.name.split(".").pop();
        if (!fileExt) continue;

        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
        const filePath = `products/${fileName}`;

        try {
          // Upload file
          const { error: uploadError } = await supabase.storage
            .from("product-images")
            .upload(filePath, file, {
              cacheControl: "3600",
              upsert: false,
            });

          if (uploadError) {
            console.error(`Upload error for ${file.name}:`, uploadError);
            toast.error(`Failed to upload ${file.name}`);
            continue;
          }

          // Get public URL - FIXED: getPublicUrl is SYNCHRONOUS, no await needed
          const { data } = supabase.storage
            .from("product-images")
            .getPublicUrl(filePath);

          uploadedUrls.push(data.publicUrl);

          // Update progress
          const progress = Math.round(((i + 1) / totalFiles) * 100);
          setImageUploadProgress(progress);
        } catch (error) {
          console.error(`Error uploading ${file.name}:`, error);
          toast.error(`Error uploading ${file.name}`);
        }
      }

      return uploadedUrls;
    } finally {
      setImageUploadProgress(0);
    }
  };

  // ====== FORM HELPERS ======

  // Key Features
  const addKeyFeature = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      key_features: [...prev.key_features, ""],
    }));
  }, []);

  const removeKeyFeature = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      key_features: prev.key_features.filter((_, i) => i !== index),
    }));
  }, []);

  const updateKeyFeature = useCallback((index: number, value: string) => {
    setFormData((prev) => {
      const updated = [...prev.key_features];
      updated[index] = value;
      return { ...prev, key_features: updated };
    });
  }, []);

  // Specifications
  const addSpecification = useCallback(() => {
    setFormData((prev) => ({
      ...prev,
      specifications: [...prev.specifications, { key: "", value: "" }],
    }));
  }, []);

  const removeSpecification = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      specifications: prev.specifications.filter((_, i) => i !== index),
    }));
  }, []);

  const updateSpecification = useCallback(
    (index: number, field: "key" | "value", value: string) => {
      setFormData((prev) => {
        const updated = [...prev.specifications];
        updated[index][field] = value;
        return { ...prev, specifications: updated };
      });
    },
    [],
  );

  // Tags
  const addTag = useCallback((tag: string) => {
    const trimmedTag = tag.trim().toLowerCase();
    if (!trimmedTag) return;

    setFormData((prev) => {
      if (prev.tags.includes(trimmedTag)) {
        toast.warning("Tag already exists");
        return prev;
      }
      return {
        ...prev,
        tags: [...prev.tags, trimmedTag],
      };
    });
  }, []);

  const removeTag = useCallback((index: number) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((_, i) => i !== index),
    }));
  }, []);

  // ====== CRUD OPERATIONS ======

  // Handle form submit (Create/Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Validate required fields
      if (!formData.name.trim() || !formData.brand.trim()) {
        toast.error("Product name and brand are required");
        return;
      }

      if (!formData.category_id) {
        toast.error("Please select a category");
        return;
      }

      // Upload new images
      const uploadedUrls = await uploadImages();

      // Convert specifications to object
      const specsObject: Record<string, string> = {};
      formData.specifications.forEach((spec) => {
        if (spec.key.trim() && spec.value.trim()) {
          specsObject[spec.key.trim()] = spec.value.trim();
        }
      });

      // Filter empty key features
      const filteredFeatures = formData.key_features.filter((f) => f.trim());

      // Prepare product data with required fields
      const productData: Omit<DBProduct, "id" | "created_at" | "updated_at"> = {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        price: Number(formData.price),
        stock: Number(formData.stock),
        discount_price: formData.discount_price
          ? Number(formData.discount_price)
          : null,
        images: [...formData.images, ...uploadedUrls],
        category_id: formData.category_id || null,
        brand: formData.brand.trim() || null,
        featured: formData.featured,
        condition: formData.condition,
        model_name: formData.model_name.trim() || null,
        color: formData.color.trim() || null,
        warranty_info: formData.warranty_info.trim() || null,
        key_features: filteredFeatures.length > 0 ? filteredFeatures : null,
        specifications:
          Object.keys(specsObject).length > 0 ? specsObject : null,
        sku: formData.sku.trim() || generateSKU(),
        tags: formData.tags.length > 0 ? formData.tags : null,
      };

      let error;
      if (productToEdit) {
        const { error: updateError } = await supabase
          .from("products")
          .update(productData)
          .eq("id", productToEdit.id);
        error = updateError;
      } else {
        // Type assertion - we've validated all required fields
        const { error: insertError } = await supabase
          .from("products")
          .insert([productData] as any);
        error = insertError;
      }

      if (error) {
        console.error("Save error:", error);
        toast.error("Failed to save product");
        throw error;
      }

      toast.success(
        productToEdit
          ? "Product updated successfully"
          : "Product created successfully",
      );

      // Reset and close
      resetForm();
      setIsAddEditDialogOpen(false);
      await fetchProducts();
    } catch (err) {
      console.error("Unexpected error:", err);
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle edit - populate form
  const handleEdit = useCallback((product: DBProduct) => {
    setProductToEdit(product);

    // Convert specifications object to array
    const specsArray: Specification[] = [];
    if (product.specifications) {
      Object.entries(product.specifications).forEach(([key, value]) => {
        specsArray.push({ key, value });
      });
    }
    if (specsArray.length === 0) {
      specsArray.push({ key: "", value: "" });
    }

    // Ensure key_features has at least one entry
    const features =
      product.key_features && product.key_features.length > 0
        ? product.key_features
        : [""];

    setFormData({
      name: product.name,
      description: product.description || "",
      price: product.price,
      stock: product.stock || 0,
      brand: product.brand || "",
      category_id: product.category_id || "",
      discount_price: product.discount_price,
      images: product.images || [],
      featured: product.featured || false,
      condition: product.condition === "refurbished" ? "refurbished" : "new",
      model_name: product.model_name || "",
      color: product.color || "",
      warranty_info: product.warranty_info || "",
      key_features: features,
      specifications: specsArray,
      sku: product.sku || "",
      tags: product.tags || [],
    });

    setImagePreviews([]);
    setImageFiles([]);
    setIsAddEditDialogOpen(true);
  }, []);

  // Handle delete with image cleanup
  const handleDelete = async (productId: string) => {
    try {
      const product = products.find((p) => p.id === productId);
      if (!product) {
        toast.error("Product not found");
        return;
      }

      // Delete associated images from storage
      if (product.images && product.images.length > 0) {
        const deletePromises = product.images.map(async (imageUrl) => {
          try {
            const path = imageUrl.split("/").pop();
            if (path) {
              await supabase.storage
                .from("product-images")
                .remove([`products/${path}`]);
            }
          } catch (error) {
            console.error("Error deleting image:", error);
          }
        });

        await Promise.all(deletePromises);
      }

      // Delete product from database
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", productId);

      if (error) {
        console.error("Delete error:", error);
        toast.error("Failed to delete product");
        throw error;
      }

      toast.success("Product deleted successfully");
      await fetchProducts();
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Error deleting product");
    } finally {
      setIsDeleteDialogOpen(false);
      setProductToDelete(null);
    }
  };

  // Handle duplicate product
  const handleDuplicate = async (product: DBProduct) => {
    try {
      // Create duplicate data
      const duplicateData: Omit<DBProduct, "id" | "created_at" | "updated_at"> =
        {
          name: `${product.name} (Copy)`,
          description: product.description,
          price: product.price,
          stock: product.stock,
          discount_price: product.discount_price,
          images: product.images,
          category_id: product.category_id,
          brand: product.brand,
          featured: false,
          condition: product.condition || "new",
          model_name: product.model_name,
          color: product.color,
          warranty_info: product.warranty_info,
          key_features: product.key_features,
          specifications: product.specifications,
          sku: generateSKU(),
          tags: product.tags,
        };

      const { error } = await supabase
        .from("products")
        .insert([duplicateData] as any);

      if (error) {
        console.error("Duplicate error:", error);
        toast.error("Failed to duplicate product");
        throw error;
      }

      toast.success("Product duplicated successfully");
      await fetchProducts();
    } catch (error) {
      console.error("Error duplicating product:", error);
      toast.error("Failed to duplicate product");
    }
  };

  // Reset form to initial state
  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      description: "",
      price: 0,
      stock: 0,
      brand: "",
      category_id: "",
      discount_price: null,
      images: [],
      featured: false,
      condition: "new",
      model_name: "",
      color: "",
      warranty_info: "",
      key_features: [""],
      specifications: [{ key: "", value: "" }],
      sku: "",
      tags: [],
    });
    setProductToEdit(null);
    setImageFiles([]);
    setImagePreviews([]);
  }, []);

  // ====== EXPORT & UTILITIES ======

  // Export products to CSV
  const exportToCSV = useCallback(() => {
    try {
      const headers = [
        "Name",
        "Brand",
        "Category",
        "Price",
        "Discount Price",
        "Stock",
        "SKU",
        "Featured",
      ];

      const rows = products.map((p) => [
        p.name,
        p.brand || "",
        getCategoryName(p.category_id),
        p.price.toString(),
        (p.discount_price || "").toString(),
        (p.stock || 0).toString(),
        p.sku || "",
        p.featured ? "Yes" : "No",
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `products-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);

      toast.success("Products exported to CSV");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export products");
    }
  }, [products, getCategoryName]);

  // ====== RENDER HELPERS ======

  // Loading state
  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="h-full flex flex-col overflow-hidden">
        {/* Header - Fixed */}
        <div className="flex-shrink-0 pb-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">
                Products Management
              </h1>
              <p className="text-muted-foreground text-sm">
                {products.length} total products • {filteredProducts.length}{" "}
                showing
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={exportToCSV}>
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <ExcelProductImport onImportComplete={fetchProducts} />
              <Button size="sm" onClick={() => setIsAddEditDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Product
              </Button>
            </div>
          </div>

          {/* Filters - Fixed */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, brand, or SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-[160px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterStock} onValueChange={setFilterStock}>
                <SelectTrigger className="w-[160px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Stock" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Stock</SelectItem>
                  <SelectItem value="in-stock">In Stock</SelectItem>
                  <SelectItem value="low-stock">Low Stock</SelectItem>
                  <SelectItem value="out-of-stock">Out of Stock</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Products Table - Scrollable */}
        <div className="flex-1 overflow-hidden rounded-md border">
          <div className="h-full overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="w-16">Image</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-center">Stock</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right w-[140px]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="text-center py-12 text-muted-foreground"
                    >
                      {products.length === 0 ? (
                        <div>
                          <ImageIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="font-medium">No products yet</p>
                          <p className="text-sm">
                            Get started by adding your first product
                          </p>
                        </div>
                      ) : (
                        <div>
                          <Search className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="font-medium">No products found</p>
                          <p className="text-sm">
                            Try adjusting your search or filters
                          </p>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredProducts.map((product) => (
                    <TableRow key={product.id} className="hover:bg-muted/50">
                      <TableCell>
                        {product.images?.[0] ? (
                          <img
                            src={product.images[0]}
                            alt={product.name}
                            className="h-12 w-12 object-cover rounded border"
                          />
                        ) : (
                          <div className="h-12 w-12 bg-muted rounded flex items-center justify-center border">
                            <ImageIcon className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="max-w-[200px]">
                          <p className="font-medium truncate">{product.name}</p>
                          {product.model_name && (
                            <p className="text-sm text-muted-foreground truncate">
                              {product.model_name}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{product.brand || "—"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {getCategoryName(product.category_id)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                          {product.sku || "—"}
                        </code>
                      </TableCell>
                      <TableCell className="text-right">
                        {product.discount_price ? (
                          <div>
                            <p className="font-medium text-sm">
                              KSh {product.discount_price.toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground line-through">
                              KSh {product.price.toLocaleString()}
                            </p>
                          </div>
                        ) : (
                          <span className="font-medium text-sm">
                            KSh {product.price.toLocaleString()}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={
                            (product.stock || 0) > 10
                              ? "default"
                              : (product.stock || 0) > 0
                                ? "secondary"
                                : "destructive"
                          }
                          className="text-xs"
                        >
                          {product.stock || 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {product.featured && (
                          <Badge variant="default" className="gap-1 text-xs">
                            <CheckCircle2 className="h-3 w-3" />
                            Featured
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setProductToPreview(product);
                              setIsPreviewDialogOpen(true);
                            }}
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleEdit(product)}
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleDuplicate(product)}
                            title="Duplicate"
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => {
                              setProductToDelete(product.id);
                              setIsDeleteDialogOpen(true);
                            }}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* ========== Dialogs ========== */}

      {/* Add/Edit Product Dialog */}
      <Dialog
        open={isAddEditDialogOpen}
        onOpenChange={(open) => {
          setIsAddEditDialogOpen(open);
          if (!open) {
            resetForm();
          }
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {productToEdit ? "Edit Product" : "Add New Product"}
            </DialogTitle>
            <DialogDescription>
              {productToEdit
                ? "Update the product details below."
                : "Fill in the product details to create a new product."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="basic">Basic</TabsTrigger>
                <TabsTrigger value="pricing">Pricing</TabsTrigger>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="images">Images</TabsTrigger>
                <TabsTrigger value="variants" disabled={!productToEdit}>
                  Variants
                </TabsTrigger>
              </TabsList>

              {/* Basic Info Tab */}
              <TabsContent value="basic" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Label htmlFor="name">
                      Product Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="name"
                      required
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      placeholder="e.g. Apple iPhone 16 Pro Max 256GB"
                    />
                  </div>
                  <div>
                    <Label htmlFor="brand">
                      Brand <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="brand"
                      required
                      value={formData.brand}
                      onChange={(e) =>
                        setFormData({ ...formData, brand: e.target.value })
                      }
                      placeholder="e.g. Apple, Samsung, HP"
                      list="brand-suggestions"
                    />
                    <datalist id="brand-suggestions">
                      {existingBrands.map((brand) => (
                        <option key={brand} value={brand} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <Label htmlFor="model">Model Name</Label>
                    <Input
                      id="model"
                      value={formData.model_name}
                      onChange={(e) =>
                        setFormData({ ...formData, model_name: e.target.value })
                      }
                      placeholder="e.g. iPhone 16 Pro Max"
                    />
                  </div>
                  <div>
                    <Label htmlFor="category">
                      Category <span className="text-destructive">*</span>
                    </Label>
                    <Select
                      value={formData.category_id}
                      onValueChange={(val) =>
                        setFormData({ ...formData, category_id: val })
                      }
                    >
                      <SelectTrigger id="category">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="color">Color / Variant</Label>
                    <Input
                      id="color"
                      value={formData.color}
                      onChange={(e) =>
                        setFormData({ ...formData, color: e.target.value })
                      }
                      placeholder="e.g. Black Titanium, Space Gray"
                    />
                  </div>
                  <div>
                    <Label htmlFor="condition">Condition</Label>
                    <Select
                      value={formData.condition}
                      onValueChange={(value: "new" | "refurbished") =>
                        setFormData({ ...formData, condition: value })
                      }
                    >
                      <SelectTrigger id="condition">
                        <SelectValue placeholder="Select condition" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="new">New</SelectItem>
                        <SelectItem value="refurbished">Refurbished</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="sku">SKU (Stock Keeping Unit)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="sku"
                        value={formData.sku}
                        onChange={(e) =>
                          setFormData({ ...formData, sku: e.target.value })
                        }
                        placeholder="Auto-generated if left empty"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          setFormData({ ...formData, sku: generateSKU() })
                        }
                      >
                        Generate
                      </Button>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      placeholder="Detailed product description..."
                      rows={5}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label>Tags (for search & filtering)</Label>
                    <div className="flex gap-2 mb-2">
                      <Input
                        placeholder="Add tag and press Enter"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addTag(e.currentTarget.value);
                            e.currentTarget.value = "";
                          }
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {formData.tags.map((tag, index) => (
                        <Badge key={index} variant="secondary">
                          {tag}
                          <button
                            type="button"
                            onClick={() => removeTag(index)}
                            className="ml-2 hover:text-destructive"
                            aria-label={`Remove tag ${tag}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Pricing & Stock Tab */}
              <TabsContent value="pricing" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="price">
                      Price (KSh) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="price"
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.price}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          price: Number(e.target.value) || 0,
                        })
                      }
                      placeholder="Regular price"
                    />
                  </div>
                  <div>
                    <Label htmlFor="discount">Discount Price (KSh)</Label>
                    <Input
                      id="discount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.discount_price ?? ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          discount_price: e.target.value
                            ? Number(e.target.value)
                            : null,
                        })
                      }
                      placeholder="Sale price (optional)"
                    />
                    {formData.discount_price && formData.price > 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {Math.round(
                          ((formData.price - formData.discount_price) /
                            formData.price) *
                            100,
                        )}
                        % off
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="stock">
                      Stock Quantity <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="stock"
                      required
                      type="number"
                      min="0"
                      value={formData.stock}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          stock: Number(e.target.value) || 0,
                        })
                      }
                      placeholder="Available quantity"
                    />
                    {formData.stock <= 10 && formData.stock > 0 && (
                      <p className="text-sm text-amber-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Low stock warning
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="warranty">Warranty Information</Label>
                    <Input
                      id="warranty"
                      value={formData.warranty_info}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          warranty_info: e.target.value,
                        })
                      }
                      placeholder="e.g. 1 Year Manufacturer Warranty"
                    />
                  </div>
                  <div className="flex items-center gap-3 md:col-span-2 p-4 border rounded-lg">
                    <Switch
                      id="featured"
                      checked={formData.featured}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, featured: checked })
                      }
                    />
                    <div>
                      <Label htmlFor="featured" className="cursor-pointer">
                        Featured Product
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Display this product prominently on the homepage
                      </p>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Details Tab */}
              <TabsContent value="details" className="space-y-6 mt-4">
                {/* Key Features */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <Label className="text-base font-semibold">
                        Key Features
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Highlight 3-5 key selling points
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addKeyFeature}
                    >
                      <PlusCircle className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {formData.key_features.map((feature, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          value={feature}
                          onChange={(e) =>
                            updateKeyFeature(index, e.target.value)
                          }
                          placeholder={`Feature ${index + 1}`}
                        />
                        {formData.key_features.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeKeyFeature(index)}
                            aria-label={`Remove feature ${index + 1}`}
                          >
                            <MinusCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Technical Specifications */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <Label className="text-base font-semibold">
                        Technical Specifications
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Add detailed technical information
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addSpecification}
                    >
                      <PlusCircle className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {formData.specifications.map((spec, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          value={spec.key}
                          onChange={(e) =>
                            updateSpecification(index, "key", e.target.value)
                          }
                          placeholder="Spec name"
                          className="w-1/3"
                        />
                        <Input
                          value={spec.value}
                          onChange={(e) =>
                            updateSpecification(index, "value", e.target.value)
                          }
                          placeholder="Value"
                          className="flex-1"
                        />
                        {formData.specifications.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeSpecification(index)}
                            aria-label={`Remove specification ${index + 1}`}
                          >
                            <MinusCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>

              {/* Images Tab */}
              <TabsContent value="images" className="space-y-4 mt-4">
                <div>
                  <Label>Product Images (Max {MAX_IMAGES})</Label>
                  <p className="text-sm text-muted-foreground mb-3">
                    Upload high-quality images. First image is the main display
                    image. Max 5MB per image.
                  </p>
                  <div className="border-2 border-dashed rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                    <Input
                      type="file"
                      accept={IMAGE_ACCEPT_TYPES}
                      multiple
                      onChange={handleImageChange}
                      className="hidden"
                      id="image-upload"
                    />
                    <label
                      htmlFor="image-upload"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      <div>
                        <p className="font-medium">Click to upload images</p>
                        <p className="text-sm text-muted-foreground">
                          PNG, JPG, WEBP up to 5MB
                        </p>
                      </div>
                    </label>
                  </div>

                  {imageUploadProgress > 0 && (
                    <div className="mt-4">
                      <div className="flex justify-between text-sm mb-1">
                        <span>Uploading...</span>
                        <span>{imageUploadProgress}%</span>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all"
                          style={{ width: `${imageUploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Existing Images */}
                  {formData.images.length > 0 && (
                    <div className="mt-6">
                      <p className="text-sm font-medium mb-3">
                        Current Images ({formData.images.length}/{MAX_IMAGES})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {formData.images.map((url, index) => (
                          <div
                            key={url}
                            className="relative aspect-square group"
                          >
                            <img
                              src={url}
                              alt={`Product image ${index + 1}`}
                              className="w-full h-full object-cover rounded-lg border"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                              <Button
                                type="button"
                                size="icon"
                                variant="destructive"
                                onClick={() => removeExistingImage(index)}
                                aria-label={`Remove image ${index + 1}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                            {index === 0 && (
                              <Badge className="absolute top-2 left-2">
                                Main
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* New Image Previews */}
                  {imagePreviews.length > 0 && (
                    <div className="mt-6">
                      <p className="text-sm font-medium mb-3">
                        New Images ({imagePreviews.length})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                        {imagePreviews.map((preview, index) => (
                          <div
                            key={index}
                            className="relative aspect-square group"
                          >
                            <img
                              src={preview}
                              alt={`New image preview ${index + 1}`}
                              className="w-full h-full object-cover rounded-lg border"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                              <Button
                                type="button"
                                size="icon"
                                variant="destructive"
                                onClick={() => removeImageFile(index)}
                                aria-label={`Remove new image ${index + 1}`}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                            <Badge
                              className="absolute top-2 left-2"
                              variant="secondary"
                            >
                              New
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Variants Tab */}
              <TabsContent value="variants" className="mt-4">
                {productToEdit ? (
                  <ProductVariantManager
                    productId={productToEdit.id}
                    productName={formData.name}
                  />
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <Settings className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p className="font-medium">Variants Not Available</p>
                    <p className="text-sm">
                      Save the product first, then you can add variants
                    </p>
                  </div>
                )}
              </TabsContent>
            </Tabs>

            <DialogFooter className="mt-6 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : productToEdit ? (
                  "Update Product"
                ) : (
                  "Create Product"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this product? This action cannot
              be undone and will also delete all associated images.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => productToDelete && handleDelete(productToDelete)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Preview Dialog */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Product Preview</DialogTitle>
            <DialogDescription>
              View product details and information.
            </DialogDescription>
          </DialogHeader>
          {productToPreview && (
            <div className="space-y-6">
              {/* Images */}
              {productToPreview.images &&
                productToPreview.images.length > 0 && (
                  <div className="grid grid-cols-2 gap-4">
                    {productToPreview.images.map((img, idx) => (
                      <img
                        key={idx}
                        src={img}
                        alt={`Product preview ${idx + 1}`}
                        className="w-full aspect-square object-cover rounded-lg border"
                      />
                    ))}
                  </div>
                )}

              {/* Basic Info */}
              <div>
                <h3 className="text-2xl font-bold mb-2">
                  {productToPreview.name}
                </h3>
                {productToPreview.brand && (
                  <p className="text-muted-foreground">
                    {productToPreview.brand}
                  </p>
                )}
              </div>

              {/* Price */}
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold">
                  KSh{" "}
                  {(
                    productToPreview.discount_price || productToPreview.price
                  ).toLocaleString()}
                </span>
                {productToPreview.discount_price && (
                  <span className="text-xl text-muted-foreground line-through">
                    KSh {productToPreview.price.toLocaleString()}
                  </span>
                )}
              </div>

              {/* Description */}
              {productToPreview.description && (
                <div>
                  <h4 className="font-semibold mb-2">Description</h4>
                  <p className="text-muted-foreground">
                    {productToPreview.description}
                  </p>
                </div>
              )}

              {/* Key Features */}
              {productToPreview.key_features &&
                productToPreview.key_features.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Key Features</h4>
                    <ul className="list-disc list-inside space-y-1">
                      {productToPreview.key_features.map((feature, idx) => (
                        <li key={idx} className="text-muted-foreground">
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {/* Specifications */}
              {productToPreview.specifications && (
                <div>
                  <h4 className="font-semibold mb-2">Specifications</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(productToPreview.specifications).map(
                      ([key, value]) => (
                        <div
                          key={key}
                          className="flex justify-between p-2 border rounded"
                        >
                          <span className="font-medium">{key}:</span>
                          <span className="text-muted-foreground">{value}</span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              )}

              {/* Additional Info */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                {productToPreview.sku && (
                  <div>
                    <span className="font-medium">SKU:</span>{" "}
                    <code className="bg-muted px-2 py-1 rounded">
                      {productToPreview.sku}
                    </code>
                  </div>
                )}
                {productToPreview.warranty_info && (
                  <div>
                    <span className="font-medium">Warranty:</span>{" "}
                    {productToPreview.warranty_info}
                  </div>
                )}
                <div>
                  <span className="font-medium">Condition:</span>{" "}
                  {productToPreview.condition === "refurbished"
                    ? "Refurbished"
                    : "New"}
                </div>
                <div>
                  <span className="font-medium">Stock:</span>{" "}
                  <Badge
                    variant={
                      (productToPreview.stock || 0) > 10
                        ? "default"
                        : (productToPreview.stock || 0) > 0
                          ? "secondary"
                          : "destructive"
                    }
                  >
                    {productToPreview.stock || 0} units
                  </Badge>
                </div>
                <div>
                  <span className="font-medium">Featured:</span>{" "}
                  {productToPreview.featured ? "Yes" : "No"}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
