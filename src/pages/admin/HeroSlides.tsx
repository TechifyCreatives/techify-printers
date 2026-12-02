import { AdminLayout } from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { BannerImageUpload } from "@/components/admin/BannerImageUpload";

interface HeroBanner {
  id: string;
  image_url: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  description: string | null;
  cta_text: string | null;
  cta_link: string | null;
  position: number;
  is_active: boolean;
}

const blank: Omit<HeroBanner, "id"> = {
  image_url: "",
  eyebrow: "",
  title: "",
  subtitle: "",
  description: "",
  cta_text: "",
  cta_link: "",
  position: 0,
  is_active: true,
};

const AdminHeroSlides = () => {
  const [items, setItems] = useState<HeroBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<HeroBanner> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("hero_banners")
      .select("*")
      .order("position", { ascending: true });
    if (error) toast.error("Failed to load hero slides");
    setItems((data || []) as HeroBanner[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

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
      description: editing.description || null,
      cta_text: editing.cta_text || null,
      cta_link: editing.cta_link || null,
      position: editing.position ?? items.length + 1,
      is_active: editing.is_active ?? true,
    };
    const { error } = editing.id
      ? await supabase.from("hero_banners").update(payload).eq("id", editing.id)
      : await supabase.from("hero_banners").insert(payload);
    setSaving(false);
    if (error) {
      toast.error("Save failed: " + error.message);
      return;
    }
    toast.success("Hero slide saved");
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this hero slide?")) return;
    const { error } = await supabase.from("hero_banners").delete().eq("id", id);
    if (error) {
      toast.error("Delete failed");
      return;
    }
    toast.success("Hero slide deleted");
    load();
  };

  const toggleActive = async (b: HeroBanner) => {
    const { error } = await supabase
      .from("hero_banners")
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

  const move = async (b: HeroBanner, direction: -1 | 1) => {
    const sorted = [...items].sort((a, c) => a.position - c.position);
    const idx = sorted.findIndex((x) => x.id === b.id);
    const swap = sorted[idx + direction];
    if (!swap) return;
    await Promise.all([
      supabase
        .from("hero_banners")
        .update({ position: swap.position })
        .eq("id", b.id),
      supabase
        .from("hero_banners")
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
            <h1 className="text-2xl md:text-3xl font-bold">Hero Slides</h1>
            <p className="text-sm text-muted-foreground">
              Top hero carousel slides shown at the top of the homepage.
            </p>
          </div>
          <Button onClick={() => setEditing({ ...blank, position: items.length + 1 })}>
            <Plus className="h-4 w-4" /> New slide
          </Button>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground border rounded-lg">
            No hero slides yet. Create your first slide.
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
                  className="w-full md:w-48 h-24 object-cover rounded-md bg-muted"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline">#{b.position}</Badge>
                    {b.is_active ? (
                      <Badge>Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </div>
                  <h3 className="font-semibold truncate">{b.title}</h3>
                  {b.subtitle && (
                    <p className="text-sm text-muted-foreground truncate">
                      {b.subtitle}
                    </p>
                  )}
                  {b.description && (
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {b.description}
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
            <DialogTitle>{editing?.id ? "Edit hero slide" : "New hero slide"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <BannerImageUpload
                value={editing.image_url || ""}
                onChange={(v) => setEditing({ ...editing, image_url: v })}
                folder="hero"
                label="Hero image"
              />
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Eyebrow</Label>
                  <Input
                    value={editing.eyebrow || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, eyebrow: e.target.value })
                    }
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
                  placeholder="OCTOBER TECH"
                />
              </div>
              <div className="space-y-2">
                <Label>Subtitle</Label>
                <Input
                  value={editing.subtitle || ""}
                  onChange={(e) =>
                    setEditing({ ...editing, subtitle: e.target.value })
                  }
                  placeholder="Save up to 60%"
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  rows={2}
                  value={editing.description || ""}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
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
                    placeholder="EXPLORE"
                  />
                </div>
                <div className="space-y-2">
                  <Label>CTA link</Label>
                  <Input
                    value={editing.cta_link || ""}
                    onChange={(e) =>
                      setEditing({ ...editing, cta_link: e.target.value })
                    }
                    placeholder="/products"
                  />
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
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save slide
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminHeroSlides;
