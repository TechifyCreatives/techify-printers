import { AdminLayout } from "@/components/admin/AdminLayout";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Loader2, Search, Trash2, Eye, ArrowUpDown } from "lucide-react";

type Status = "pending" | "in_progress" | "completed";

interface RepairRequest {
  id: string;
  device_type: string;
  issue_description: string;
  customer_name: string;
  phone_number: string;
  status: Status;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_LABEL: Record<Status, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
};

const STATUS_VARIANT: Record<Status, "default" | "secondary" | "outline"> = {
  pending: "outline",
  in_progress: "default",
  completed: "secondary",
};

const PAGE_SIZE = 10;

const AdminRepairRequests = () => {
  const [items, setItems] = useState<RepairRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [search, setSearch] = useState("");
  const [sortDesc, setSortDesc] = useState(true);
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<RepairRequest | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("repair_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error("Failed to load repair requests");
    setItems((data || []) as RepairRequest[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    let list = items;
    if (statusFilter !== "all") list = list.filter((r) => r.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.customer_name.toLowerCase().includes(q) ||
          r.phone_number.toLowerCase().includes(q) ||
          r.device_type.toLowerCase().includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      const av = new Date(a.created_at).getTime();
      const bv = new Date(b.created_at).getTime();
      return sortDesc ? bv - av : av - bv;
    });
    return list;
  }, [items, statusFilter, search, sortDesc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search, sortDesc]);

  const updateStatus = async (id: string, status: Status) => {
    const { error } = await supabase
      .from("repair_requests")
      .update({ status })
      .eq("id", id);
    if (error) {
      toast.error("Failed to update status");
      return;
    }
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    toast.success("Status updated");
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this repair request? This cannot be undone.")) return;
    const { error } = await supabase.from("repair_requests").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete");
      return;
    }
    setItems((prev) => prev.filter((r) => r.id !== id));
    toast.success("Repair request deleted");
  };

  const counts = useMemo(() => {
    return {
      all: items.length,
      pending: items.filter((r) => r.status === "pending").length,
      in_progress: items.filter((r) => r.status === "in_progress").length,
      completed: items.filter((r) => r.status === "completed").length,
    };
  }, [items]);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Repair Requests</h1>
            <p className="text-sm text-muted-foreground">
              Manage customer repair bookings submitted from the Repairs page.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="outline">All: {counts.all}</Badge>
            <Badge variant="outline">Pending: {counts.pending}</Badge>
            <Badge>In progress: {counts.in_progress}</Badge>
            <Badge variant="secondary">Completed: {counts.completed}</Badge>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, phone, or device..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as never)}>
            <SelectTrigger className="md:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => setSortDesc((s) => !s)}
            className="md:w-auto"
          >
            <ArrowUpDown className="h-4 w-4" />
            Date {sortDesc ? "↓" : "↑"}
          </Button>
        </div>

        <div className="rounded-lg border bg-card overflow-hidden">
          {loading ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : pageItems.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              No repair requests found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Device</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.customer_name}</TableCell>
                    <TableCell className="font-mono text-sm">{r.phone_number}</TableCell>
                    <TableCell>{r.device_type}</TableCell>
                    <TableCell>
                      <Select
                        value={r.status}
                        onValueChange={(v) => updateStatus(r.id, v as Status)}
                      >
                        <SelectTrigger className="h-8 w-36">
                          <Badge variant={STATUS_VARIANT[r.status]}>
                            {STATUS_LABEL[r.status]}
                          </Badge>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="in_progress">In progress</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(r.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setViewing(r)}
                          aria-label="View details"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => remove(r.id)}
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Pagination */}
        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Page {page} of {totalPages} · {filtered.length} request
              {filtered.length === 1 ? "" : "s"}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Repair Request Details</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 text-sm">
              <Field label="Customer" value={viewing.customer_name} />
              <Field label="Phone" value={viewing.phone_number} mono />
              <Field label="Device" value={viewing.device_type} />
              <Field label="Status" value={STATUS_LABEL[viewing.status]} />
              <Field
                label="Submitted"
                value={new Date(viewing.created_at).toLocaleString()}
              />
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
                  Issue description
                </p>
                <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-3">
                  {viewing.issue_description}
                </p>
              </div>
              <div className="flex gap-2 pt-2">
                <Button asChild variant="outline" size="sm" className="flex-1">
                  <a href={`tel:${viewing.phone_number}`}>Call</a>
                </Button>
                <Button asChild size="sm" className="flex-1">
                  <a
                    href={`https://wa.me/${viewing.phone_number.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

const Field = ({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) => (
  <div className="flex justify-between gap-3 border-b pb-2">
    <span className="text-muted-foreground">{label}</span>
    <span className={mono ? "font-mono" : "font-medium"}>{value}</span>
  </div>
);

export default AdminRepairRequests;
