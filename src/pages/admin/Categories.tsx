import { useEffect, useState } from "react";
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
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, ImageIcon } from "lucide-react";
import { toast } from "sonner";

// Define TypeScript type for Category
type Category = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  created_at: string;
};

export default function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    image_url: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching categories:", error);
      toast.error("Failed to load categories");
      return;
    }

    setCategories(data || []);
  };

  const deleteOldImage = async (url: string | null) => {
    if (!url) return;
    try {
      // Extract path from public URL (e.g., "category-images/categories/abc123.jpg")
      const urlParts = url.split("/");
      const fileName = urlParts.pop(); // Get last part
      if (fileName && !url.includes("/public/")) {
        await supabase.storage
          .from("category-images")
          .remove([`categories/${fileName}`]);
      }
    } catch (err) {
      console.warn("Failed to delete old image:", err);
    }
  };

  const uploadImage = async () => {
    if (!imageFile) return formData.image_url;

    setUploading(true);
    try {
      const fileExt = imageFile.name.split(".").pop()?.toLowerCase();
      if (!fileExt) throw new Error("Invalid file type");

      const fileName = `${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 8)}.${fileExt}`;
      const filePath = `categories/${fileName}`;

      // If editing and replacing image, optionally delete old one
      if (editId && formData.image_url) {
        await deleteOldImage(formData.image_url);
      }

      const { error: uploadError } = await supabase.storage
        .from("category-images")
        .upload(filePath, imageFile, {
          upsert: true, // Allow overwrite if needed
        });

      if (uploadError) {
        console.error("Supabase upload error:", uploadError);
        toast.error("Failed to upload image");
        return null;
      }

      const { data } = await supabase.storage
        .from("category-images")
        .getPublicUrl(filePath);

      return data.publicUrl;
    } catch (error) {
      console.error("Unexpected upload error:", error);
      toast.error("Error uploading image");
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const imageUrl = await uploadImage();
    if (imageFile && !imageUrl) return;

    const dataToSubmit = {
      name: formData.name.trim(),
      description: formData.description.trim() || null,
      image_url: imageUrl || formData.image_url || null,
    };

    let error;
    if (editId) {
      ({ error } = await supabase
        .from("categories")
        .update(dataToSubmit)
        .eq("id", editId));
      if (!error) {
        toast.success("Category updated");
      }
    } else {
      ({ error } = await supabase.from("categories").insert([dataToSubmit]));
      if (!error) {
        toast.success("Category created");
      }
    }

    if (error) {
      console.error("Database error:", error);
      toast.error(
        editId ? "Failed to update category" : "Failed to create category"
      );
      return;
    }

    setOpen(false);
    fetchCategories();
    resetForm();
  };

  const handleEdit = (category: Category) => {
    setEditId(category.id);
    setFormData({
      name: category.name,
      description: category.description || "",
      image_url: category.image_url || "",
    });
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    const categoryToDelete = categories.find((cat) => cat.id === id);
    if (categoryToDelete?.image_url) {
      await deleteOldImage(categoryToDelete.image_url);
    }

    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete category");
    } else {
      toast.success("Category deleted");
      fetchCategories();
    }
  };

  const resetForm = () => {
    setFormData({ name: "", description: "", image_url: "" });
    setEditId(null);
    setImageFile(null);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-bold">Categories</h1>
          <Dialog
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              if (!o) resetForm();
            }}
          >
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" /> Add Category
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editId ? "Edit" : "Add"} Category</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label>Category Image</Label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setImageFile(e.target.files?.[0] || null)
                        }
                        className="flex-1"
                      />
                      {imageFile && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <ImageIcon className="h-4 w-4" />
                          {imageFile.name}
                        </div>
                      )}
                    </div>
                    {formData.image_url && !imageFile && (
                      <img
                        src={formData.image_url}
                        alt="Current"
                        className="h-20 w-20 object-cover rounded border"
                      />
                    )}
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={uploading}>
                  {uploading ? "Uploading..." : editId ? "Update" : "Create"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Image</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">
                  Description
                </TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8">
                    No categories found
                  </TableCell>
                </TableRow>
              ) : (
                categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell>
                      {cat.image_url ? (
                        <img
                          src={cat.image_url}
                          alt={cat.name}
                          className="h-12 w-12 object-cover rounded"
                        />
                      ) : (
                        <div className="h-12 w-12 bg-muted rounded flex items-center justify-center">
                          <ImageIcon className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {cat.description || "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(cat)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(cat.id)}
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
    </AdminLayout>
  );
}
