import { AdminLayout } from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Megaphone,
  ExternalLink,
} from "lucide-react";

interface Announcement {
  id: string;
  text: string;
  url: string | null;
  is_active: boolean;
  priority: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

const blank: Omit<Announcement, "id" | "created_at"> = {
  text: "",
  url: "",
  is_active: true,
  priority: 0,
  starts_at: null,
  ends_at: null,
};

const AdminAnnouncements = () => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Announcement> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("announcements")
      .select("*")
      .order("priority", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) toast.error("Failed to load announcements");
    setItems((data || []) as Announcement[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    const maxPriority = items.length > 0 ? Math.max(...items.map((i) => i.priority)) : 0;
    setEditing({ ...blank, priority: maxPriority + 10 });
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.text?.trim()) {
      toast.error("Announcement text is required");
      return;
    }
    setSaving(true);

    const payload = {
      text: editing.text.trim(),
      url: editing.url?.trim() || null,
      is_active: editing.is_active ?? true,
      priority: editing.priority ?? 0,
      starts_at: editing.starts_at || null,
      ends_at: editing.ends_at || null,
    };

    const { error } = editing.id
      ? await supabase.from("announcements").update(payload).eq("id", editing.id)
      : await supabase.from("announcements").insert(payload);

    setSaving(false);
    if (error) {
      toast.error("Save failed: " + error.message);
      return;
    }

    toast.success(editing.id ? "Announcement updated" : "Announcement created");
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this announcement? This cannot be undone.")) return;
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (error) {
      toast.error("Delete failed: " + error.message);
      return;
    }
    toast.success("Announcement deleted");
    load();
  };

  const toggleActive = async (item: Announcement) => {
    const { error } = await supabase
      .from("announcements")
      .update({ is_active: !item.is_active })
      .eq("id", item.id);
    if (error) {
      toast.error("Update failed");
      return;
    }
    setItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, is_active: !x.is_active } : x)),
    );
  };

  const adjustPriority = async (item: Announcement, direction: -1 | 1) => {
    const sorted = [...items].sort((a, b) => b.priority - a.priority);
    const idx = sorted.findIndex((x) => x.id === item.id);
    const swap = sorted[idx - direction]; // higher index = lower priority
    if (!swap) return;
    await Promise.all([
      supabase
        .from("announcements")
        .update({ priority: swap.priority })
        .eq("id", item.id),
      supabase
        .from("announcements")
        .update({ priority: item.priority })
        .eq("id", swap.id),
    ]);
    load();
  };

  const formatDate = (value: string | null) => {
    if (!value) return null;
    return new Date(value).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const isScheduled = (item: Announcement) =>
    Boolean(item.starts_at || item.ends_at);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
              <Megaphone className="h-7 w-7 text-primary" />
              Announcements
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage the promotional announcement bar shown at the top of every page.
              The highest-priority active announcement is displayed.
            </p>
          </div>
          <Button onClick={openNew}>
            <Plus className="h-4 w-4 mr-1" /> New Announcement
          </Button>
        </div>

        {/* Live preview of what visitors see */}
        {items.some((i) => i.is_active) && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Currently displayed to visitors
            </p>
            {(() => {
              const active = [...items]
                .filter((i) => i.is_active)
                .sort((a, b) => b.priority - a.priority)[0];
              return active ? (
                <div className="bg-primary rounded-md px-4 py-2 text-center text-sm font-medium text-primary-foreground">
                  {active.text}
                  {active.url && (
                    <span className="ml-2 opacity-70 text-xs">→ {active.url}</span>
                  )}
                </div>
              ) : null;
            })()}
          </div>
        )}

        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground border rounded-lg border-dashed">
            <Megaphone className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p>No announcements yet.</p>
            <p className="text-xs mt-1">
              When no announcements are active, the top bar is hidden automatically.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {[...items]
              .sort((a, b) => b.priority - a.priority)
              .map((item, i, sorted) => (
                <div
                  key={item.id}
                  className="flex flex-col md:flex-row gap-4 p-4 border rounded-lg bg-card"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">Priority {item.priority}</Badge>
                      {item.is_active ? (
                        <Badge>Active</Badge>
                      ) : (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                      {isScheduled(item) && (
                        <Badge variant="outline" className="text-xs">
                          Scheduled
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold line-clamp-2">{item.text}</p>
                    {item.url && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <ExternalLink className="h-3 w-3" />
                        {item.url}
                      </p>
                    )}
                    {isScheduled(item) && (
                      <p className="text-xs text-muted-foreground">
                        {item.starts_at && <>From {formatDate(item.starts_at)}</>}
                        {item.starts_at && item.ends_at && " — "}
                        {item.ends_at && <>Until {formatDate(item.ends_at)}</>}
                      </p>
                    )}
                  </div>

                  {/* Priority controls */}
                  <div className="flex md:flex-col gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => adjustPriority(item, 1)}
                      disabled={i === 0}
                      title="Increase priority"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => adjustPriority(item, -1)}
                      disabled={i === sorted.length - 1}
                      title="Decrease priority"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Action controls */}
                  <div className="flex md:flex-col gap-1 items-center">
                    <Switch
                      checked={item.is_active}
                      onCheckedChange={() => toggleActive(item)}
                      aria-label={item.is_active ? "Deactivate" : "Activate"}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setEditing(item)}
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => remove(item.id)}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Edit / Create Dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing?.id ? "Edit Announcement" : "New Announcement"}
            </DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>
                  Announcement Text <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={editing.text || ""}
                  onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                  placeholder="Get up to 60% OFF the latest Tech - Limited Time Offer!"
                  maxLength={500}
                />
                <p className="text-xs text-muted-foreground">
                  {(editing.text || "").length}/500 characters
                </p>
              </div>

              <div className="space-y-2">
                <Label>Link URL (optional)</Label>
                <Input
                  value={editing.url || ""}
                  onChange={(e) => setEditing({ ...editing, url: e.target.value })}
                  placeholder="/products?category=deals"
                  type="url"
                />
                <p className="text-xs text-muted-foreground">
                  If set, the announcement becomes a clickable link.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Priority</Label>
                <Input
                  type="number"
                  value={editing.priority ?? 0}
                  onChange={(e) =>
                    setEditing({ ...editing, priority: Number(e.target.value) })
                  }
                  min={0}
                  max={9999}
                />
                <p className="text-xs text-muted-foreground">
                  Higher number = shown first when multiple announcements are active.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Start Date (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={editing.starts_at ? editing.starts_at.slice(0, 16) : ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        starts_at: e.target.value
                          ? new Date(e.target.value).toISOString()
                          : null,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Date (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={editing.ends_at ? editing.ends_at.slice(0, 16) : ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        ends_at: e.target.value
                          ? new Date(e.target.value).toISOString()
                          : null,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Switch
                  checked={editing.is_active ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                  id="announcement-active"
                />
                <Label htmlFor="announcement-active" className="cursor-pointer">
                  Active (visible to visitors)
                </Label>
              </div>

              {/* Live preview */}
              {editing.text?.trim() && (
                <div className="space-y-2">
                  <Label>Preview</Label>
                  <div className="bg-primary rounded-md px-4 py-2 text-center text-sm font-medium text-primary-foreground">
                    {editing.text}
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
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editing?.id ? "Save Changes" : "Create Announcement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminAnnouncements;
