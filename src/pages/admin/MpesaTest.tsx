import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { getApiErrorMessage, readApiResponse } from "@/lib/api";
import { toast } from "sonner";
import { Loader2, AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface OrderRow {
  id: string;
  payment_status: string | null;
  total: number;
  status: string | null;
  phone: string | null;
  mpesa_code: string | null;
  created_at: string | null;
}

async function getAdminHeaders() {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  return {
    Authorization: `Bearer ${session.access_token}`,
    "Content-Type": "application/json",
  };
}

export default function MpesaTest() {
  const navigate = useNavigate();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderId, setOrderId] = useState("");
  const [loadingSim, setLoadingSim] = useState(false);
  const [loadingReconcile, setLoadingReconcile] = useState(false);
  const [lastResponse, setLastResponse] = useState<unknown>(null);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please login");
        navigate("/auth");
        return;
      }
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin")
        .maybeSingle();
      setIsAdmin(!!data);
      if (data) loadOrders();
    })();
  }, [navigate]);

  const loadOrders = async () => {
    const { data } = await supabase
      .from("orders")
      .select("id, total, status, payment_status, phone, mpesa_code, created_at")
      .order("created_at", { ascending: false })
      .limit(20);
    setOrders(data ?? []);
  };

  const simulate = async (outcome: "success" | "cancelled") => {
    if (!orderId.trim()) {
      toast.error("Enter an order ID");
      return;
    }
    setLoadingSim(true);
    setLastResponse(null);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch("/api/mpesa/simulate", {
        headers,
        method: 'POST',
        body: JSON.stringify({ orderId: orderId.trim(), outcome }),
      });
      const data = await readApiResponse<Record<string, unknown>>(
        res,
        "Simulation failed",
      );
      if (!res.ok) throw new Error(getApiErrorMessage(data, "Simulation failed"));
      setLastResponse(data);
      if (["paid", "completed"].includes(data?.orderAfter?.payment_status)) {
        toast.success(`Order marked as PAID. Receipt: ${data.orderAfter.mpesa_code}`);
      } else if (["failed", "cancelled", "timeout"].includes(data?.orderAfter?.payment_status)) {
        toast.success("Order marked as FAILED (cancelled).");
      } else {
        toast.warning("Callback ran — check the response below.");
      }
      loadOrders();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed";
      toast.error(msg);
      setLastResponse({ error: msg });
    } finally {
      setLoadingSim(false);
    }
  };

  const runReconcile = async () => {
    setLoadingReconcile(true);
    try {
      const headers = await getAdminHeaders();
      const res = await fetch("/api/mpesa/reconcile", {
        headers,
        method: 'POST',
        body: JSON.stringify({}),
      });
      const data = await readApiResponse<Record<string, unknown>>(
        res,
        "Reconciliation failed",
      );
      if (!res.ok) throw new Error(getApiErrorMessage(data, "Reconciliation failed"));
      setLastResponse(data);
      toast.success(`Reconciled: checked ${data?.checked ?? 0}, updated ${data?.updated ?? 0}`);
      loadOrders();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed";
      toast.error(msg);
    } finally {
      setLoadingReconcile(false);
    }
  };

  if (isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-12">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>Admin access required.</AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  const statusColor = (paymentStatus: string | null, status: string | null) => {
    const state = paymentStatus ?? status;
    switch (state) {
      case "paid": return "bg-green-500/15 text-green-700 dark:text-green-400";
      case "completed": return "bg-green-500/15 text-green-700 dark:text-green-400";
      case "initiated": return "bg-blue-500/15 text-blue-700 dark:text-blue-400";
      case "processing": return "bg-blue-500/15 text-blue-700 dark:text-blue-400";
      case "failed":
      case "cancelled":
      case "timeout": return "bg-destructive/15 text-destructive";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">M-Pesa Sandbox Tester</h1>
          <p className="text-muted-foreground">Simulate Daraja STK callbacks and verify order status transitions end-to-end.</p>
        </div>

        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Only available when <code className="font-mono">MPESA_ENV</code> is not <strong>production</strong>. Calls the real <code className="font-mono">mpesa-callback</code> function with a synthetic Daraja payload.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle>Simulate Callback</CardTitle>
            <CardDescription>Pick an order, then trigger a success or cancellation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="orderId">Order ID</Label>
              <Input
                id="orderId"
                placeholder="Paste order UUID"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => simulate("success")} disabled={loadingSim}>
                {loadingSim ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                Simulate Success
              </Button>
              <Button variant="destructive" onClick={() => simulate("cancelled")} disabled={loadingSim}>
                {loadingSim ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
                Simulate Cancellation
              </Button>
              <Button variant="outline" onClick={runReconcile} disabled={loadingReconcile}>
                {loadingReconcile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Run Reconciliation Now
              </Button>
            </div>
          </CardContent>
        </Card>

        {lastResponse !== null && (
          <Card>
            <CardHeader><CardTitle>Last Response</CardTitle></CardHeader>
            <CardContent>
              <pre className="text-xs bg-muted p-3 rounded overflow-auto max-h-80">
                {JSON.stringify(lastResponse, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
            <CardDescription>Click an ID to copy it into the form above.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-4">ID</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">M-Pesa Code</th>
                    <th className="py-2 pr-4">Phone</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-b hover:bg-muted/50">
                      <td className="py-2 pr-4">
                        <button
                          onClick={() => setOrderId(o.id)}
                          className="font-mono text-xs text-primary hover:underline"
                        >
                          {o.id.slice(0, 8)}…
                        </button>
                      </td>
                      <td className="py-2 pr-4">KSh {Number(o.total).toLocaleString()}</td>
                      <td className="py-2 pr-4">
                        <Badge variant="outline" className={statusColor(o.payment_status, o.status)}>
                          {o.status ?? "—"}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4 font-mono text-xs">{o.mpesa_code ?? "—"}</td>
                      <td className="py-2 pr-4">{o.phone ?? "—"}</td>
                      <td className="py-2 text-muted-foreground">
                        {o.created_at ? new Date(o.created_at).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No orders yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
