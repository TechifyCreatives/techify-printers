import { AdminLayout } from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
} from "lucide-react";
import { BannerImageUpload } from "@/components/admin/BannerImageUpload";
import { PromoBanner } from "@/components/PromoBanner";

interface Banner {
  id: string;
  image_url: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  cta_text: string | null;
  cta_link: string | null;
  align: string;
  theme: string;
  position: number;
  is_active: boolean;
}

const blank: Omit<Banner, "id"> = {
  image_url: "",
  eyebrow: "",
  title: "",
  subtitle: "",
  cta_text: "",
  cta_link: "",
  align: "left",
  theme: "light",
  position: 0,
  is_active: true,
};

const AdminBanners = () => {
  const [items, setItems] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Banner> | null>(null);
  const [previewing, setPreviewing] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("homepage_banners")
      .select("*")
      .order("position", { ascending: true });
    if (error) toast.error("Failed to load banners");
    setItems((data || []) as Banner[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setEditing({ ...blank, position: items.length + 1 });
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.image_url || !editing.title) {
      toast.error("Image and title are required");
      return;
    }
    setSaving(true);
    const payload = {
      image_url: editing.image_url,
      eyebrow: editing.eyebrow || null,
      title: editing.title,
      subtitle: editing.subtitle || null,
      cta_text: editing.cta_text || null,
      cta_link: editing.cta_link || null,
      align: editing.align || "left",
      theme: editing.theme || "light",
      position: editing.position ?? items.length + 1,
      is_active: editing.is_active ?? true,
    };
    const { error } = editing.id
      ? await supabase.from("homepage_banners").update(payload).eq("id", editing.id)
      : await supabase.from("homepage_banners").insert(payload);
    setSaving(false);
    if (error) {
      toast.error("Save failed: " + error.message);
      return;
    }
    toast.success("Banner saved");
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this banner?")) return;
    const { error } = await supabase.from("homepage_banners").delete().eq("id", id);
    if (error) {
      toast.error("Delete failed");
      return;
    }
    toast.success("Banner deleted");
    load();
  };

  const toggleActive = async (b: Banner) => {
    const { error } = await supabase
      .from("homepage_banners")
      .update({ is_active: !b.is_active })
      .eq("id", b.id);
    if (error) {
      toast.error("Update failed");
      return;
    }
    setItems((prev) =>
      prev.map((x) => (x.id === b.id ? { ...x, is_active: !x.is_active } : x))
    );
  };

  const move = async (b: Banner, direction: -1 | 1) => {
    const sorted = [...items].sort((a, c) => a.position - c.position);
    const idx = sorted.findIndex((x) => x.id === b.id);
    const swap = sorted[idx + direction];
    if (!swap) return;
    await Promise.all([
      supabase
        .from("homepage_banners")
        .update({ position: swap.position })
        .eq("id", b.id),
      supabase
        .from("homepage_banners")
        .update({ position: b.position })
        .eq("id", swap.id),
    ]);
    load();
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Homepage Banners</h1>
            <p className="text-sm text-muted-foreground">
              Promotional banners shown between category sections on the homepage.
            </p>
          </div>
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> New banner
          </Button>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground border rounded-lg">
            No banners yet. Create your first banner.
          </div>
        ) : (
          <div className="grid gap-3">
            {items.map((b, i) => (
              <div
                key={b.id}
                className="flex flex-col md:flex-row gap-4 p-4 border rounded-lg bg-card"
              >
                <img
                  src={b.image_url}
                  alt={b.title}
                  className="w-full md:w-40 h-24 object-cover rounded-md bg-muted"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline">#{b.position}</Badge>
                    {b.is_active ? (
                      <Badge>Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                    <Badge variant="outline">{b.theme}</Badge>
                  </div>
                  <h3 className="font-semibold truncate">{b.title}</h3>
                  {b.subtitle && (
                    <p className="text-sm text-muted-foreground line-clamp-1">
                      {b.subtitle}
                    </p>
                  )}
                  {b.cta_link && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      → {b.cta_link}
                    </p>
                  )}
                </div>
                <div className="flex md:flex-col gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => move(b, -1)}
                    disabled={i === 0}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => move(b, 1)}
                    disabled={i === items.length - 1}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex md:flex-col gap-1 items-center">
                  <Switch
                    checked={b.is_active}
                    onCheckedChange={() => toggleActive(b)}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setPreviewing(b)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setEditing(b)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => remove(b.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit banner" : "New banner"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <BannerImageUpload
                value={editing.image_url || ""}
                onChange={(v) => setEditing({ ...editing, image_url: v })}
                folder="banners"
              />
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Eyebrow</Label>
                  <Input
                    value={editing.eyebrow || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, eyebrow: e.target.value })
                    }
                    placeholder="Smartphones"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Position</Label>
                  <Input
                    type="number"
                    value={editing.position ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, position: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Title *</Label>
                <Input
                  value={editing.title || ""}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                  placeholder="Power On. Limits Off."
                />
              </div>
              <div className="space-y-2">
                <Label>Subtitle</Label>
                <Textarea
                  rows={2}
                  value={editing.subtitle || ""}
                  onChange={(e) =>
                    setEditing({ ...editing, subtitle: e.target.value })
                  }
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>CTA text</Label>
                  <Input
                    value={editing.cta_text || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, cta_text: e.target.value })
                    }
                    placeholder="Shop now"
                  />
                </div>
                <div className="space-y-2">
                  <Label>CTA link</Label>
                  <Input
                    value={editing.cta_link || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, cta_link: e.target.value })
                    }
                    placeholder="/category/smart-phones"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Align</Label>
                  <Select
                    value={editing.align || "left"}
                    onValueChange={(v) => setEditing({ ...editing, align: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="left">Left</SelectItem>
                      <SelectItem value="right">Right</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Theme</Label>
                  <Select
                    value={editing.theme || "light"}
                    onValueChange={(v) => setEditing({ ...editing, theme: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">Light (dark text)</SelectItem>
                      <SelectItem value="dark">Dark (white text)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={editing.is_active ?? true}
                  onCheckedChange={(v) =>
                    setEditing({ ...editing, is_active: v })
                  }
                />
                <Label className="cursor-pointer">Active</Label>
              </div>

              {/* Live preview */}
              {editing.image_url && editing.title && (
                <div>
                  <p className="text-sm font-medium mb-2">Preview</p>
                  <div className="rounded-lg overflow-hidden border">
                    <PromoBanner
                      image={editing.image_url}
                      eyebrow={editing.eyebrow || undefined}
                      title={editing.title}
                      subtitle={editing.subtitle || undefined}
                      ctaLabel={editing.cta_text || undefined}
                      ctaHref={editing.cta_link || undefined}
                      align={(editing.align as "left" | "right") || "left"}
                      theme={(editing.theme as "light" | "dark") || "light"}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save banner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview dialog */}
      <Dialog open={!!previewing} onOpenChange={(o) => !o && setPreviewing(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Banner preview</DialogTitle>
          </DialogHeader>
          {previewing && (
            <PromoBanner
              image={previewing.image_url}
              eyebrow={previewing.eyebrow || undefined}
              title={previewing.title}
              subtitle={previewing.subtitle || undefined}
              ctaLabel={previewing.cta_text || undefined}
              ctaHref={previewing.cta_link || undefined}
              align={(previewing.align as "left" | "right") || "left"}
              theme={(previewing.theme as "light" | "dark") || "light"}
            />
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminBanners;
