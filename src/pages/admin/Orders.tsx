/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle,
  Clock,
  DollarSign,
  Eye,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShoppingCart,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { NewOrderDialog } from "@/components/admin/NewOrderDialog";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { supabase } from "@/integrations/supabase/client";
import { getApiErrorMessage, readApiResponse } from "@/lib/api";
import { toast } from "sonner";

type OrderStatus = "pending" | "processing" | "completed" | "cancelled";
type PaymentStatus =
  | "pending"
  | "initiated"
  | "paid"
  | "failed"
  | "cancelled"
  | "timeout";

type Profile = {
  email?: string | null;
  id?: string;
  name?: string | null;
  phone?: string | null;
};

type Order = {
  created_at: string;
  id: string;
  mpesa_code?: string | null;
  payment_status: PaymentStatus;
  phone?: string | null;
  customer_name?: string | null;
  source?: string | null;
  payment_method?: string | null;
  amount_paid?: number | null;
  notes?: string | null;
  total_paid_note?: string | null;
  customer_email?: string | null;
  delivery_county?: string | null;
  delivery_address?: string | null;
  delivery_zone?: string | null;
  profile?: Profile | null;
  status: OrderStatus;
  total: number;
  user_id?: string | null;
};

type OrderItem = {
  id: string;
  price: number;
  product_id?: string;
  product_name?: string;
  quantity: number;
};

type OrderStats = {
  completedOrders: number;
  pendingOrders: number;
  totalOrders: number;
  totalRevenue: number;
};

type StatusFilterType = "all" | OrderStatus;

const ORDER_STATUS_OPTIONS: Array<{ label: string; value: OrderStatus }> = [
  { label: "Pending", value: "pending" },
  { label: "Processing", value: "processing" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
];

const EMPTY_STATS: OrderStats = {
  completedOrders: 0,
  pendingOrders: 0,
  totalOrders: 0,
  totalRevenue: 0,
};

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

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<OrderStats>({
    ...EMPTY_STATS,
  });
  const [loading, setLoading] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>("all");
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [payMethod, setPayMethod] = useState("mpesa");
  const [payCode, setPayCode] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  const savePayment = async (paymentStatus: "paid" | "pending") => {
    if (!selectedOrder) return;
    if (paymentStatus === "paid" && payMethod === "mpesa" && !/^[A-Z0-9]{8,12}$/.test(payCode.trim())) {
      toast.error("Enter a valid M-Pesa code, for example TK12ABC3XY");
      return;
    }
    try {
      setSavingPayment(true);
      const headers = await getAdminHeaders();
      const response = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          action: "payment",
          orderId: selectedOrder.id,
          paymentStatus,
          paymentMethod: payMethod,
          mpesaCode: payCode,
          amountPaid: payAmount,
        }),
      });
      const payload = await readApiResponse<{ error?: string; orders?: Order[]; stats?: OrderStats }>(response, "Failed to save payment");
      if (!response.ok) throw new Error(getApiErrorMessage(payload, "Failed to save payment"));
      setOrders(payload.orders || []);
      setStats(payload.stats || EMPTY_STATS);
      const updated = (payload.orders || []).find((order) => order.id === selectedOrder.id);
      if (updated) setSelectedOrder(updated);
      toast.success(paymentStatus === "paid" ? "Payment confirmed" : "Payment marked as not received");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save payment");
    } finally {
      setSavingPayment(false);
    }
  };

  useEffect(() => {
    if (!selectedOrder) return;
    setPayMethod(selectedOrder.payment_method || "mpesa");
    setPayCode(selectedOrder.mpesa_code || "");
    setPayAmount(selectedOrder.amount_paid != null ? String(selectedOrder.amount_paid) : String(selectedOrder.total || ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrder?.id]);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const headers = await getAdminHeaders();
      const response = await fetch("/api/admin/orders", {
        headers,
        method: "GET",
      });

      const payload = await readApiResponse<{
        error?: string;
        orders?: Order[];
        stats?: OrderStats;
      }>(response, "Failed to fetch orders");
      if (!response.ok) {
        throw new Error(getApiErrorMessage(payload, "Failed to fetch orders"));
      }

      setOrders(payload.orders || []);
      setStats(payload.stats || EMPTY_STATS);
      setSelectedOrder((current) => {
        if (!current) {
          return null;
        }

        return (
          payload.orders?.find((order: Order) => order.id === current.id) ||
          null
        );
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to fetch orders";
      console.error(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const channel = supabase
      .channel("admin-orders-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          fetchOrders();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchOrders]);

  const fetchOrderItems = async (orderId: string) => {
    try {
      setLoadingItems(true);
      const { data, error } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", orderId);

      if (error) {
        throw error;
      }

      const itemsWithProducts = await Promise.all(
        (data || []).map(async (item: any) => {
          let productName = item.product_name;

          if (!productName && item.product_id) {
            const { data: product } = await supabase
              .from("products")
              .select("name")
              .eq("id", item.product_id)
              .single();

            if (product?.name) {
              productName = product.name;
            }
          }

          return {
            ...item,
            price: Number(item.price) || 0,
            product_name: productName || "Unknown Product",
            quantity: Number(item.quantity) || 0,
          };
        }),
      );

      setOrderItems(itemsWithProducts);
    } catch (error) {
      console.error("Error fetching order items:", error);
      toast.error("Failed to load order items");
      setOrderItems([]);
    } finally {
      setLoadingItems(false);
    }
  };

  const handleViewOrder = async (order: Order) => {
    setSelectedOrder(order);
    await fetchOrderItems(order.id);
  };

  const handleStatusChange = async (orderId: string, value: string) => {
    if (value === "delete") {
      const confirmed = window.confirm(
        "Delete this order permanently? This cannot be undone.",
      );

      if (!confirmed) {
        return;
      }

      try {
        setUpdatingStatus(orderId);
        const headers = await getAdminHeaders();
        const response = await fetch("/api/admin/orders", {
          body: JSON.stringify({ orderId }),
          headers,
          method: "DELETE",
        });

        const payload = await readApiResponse<{
          error?: string;
          orders?: Order[];
          stats?: OrderStats;
        }>(response, "Failed to delete order");
        if (!response.ok) {
          throw new Error(getApiErrorMessage(payload, "Failed to delete order"));
        }

        setOrders(payload.orders || []);
        setStats(payload.stats || EMPTY_STATS);
        setOrderItems([]);
        setSelectedOrder((current) =>
          current?.id === orderId ? null : current,
        );
        toast.success("Order deleted successfully");
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to delete order";
        toast.error(message);
      } finally {
        setUpdatingStatus(null);
      }

      return;
    }

    try {
      setUpdatingStatus(orderId);
      const headers = await getAdminHeaders();
      const response = await fetch("/api/admin/orders", {
        body: JSON.stringify({ orderId, status: value }),
        headers,
        method: "PATCH",
      });

      const payload = await readApiResponse<{
        error?: string;
        orders?: Order[];
        stats?: OrderStats;
      }>(response, "Failed to update order status");
      if (!response.ok) {
        throw new Error(getApiErrorMessage(payload, "Failed to update order status"));
      }

      setOrders(payload.orders || []);
      setStats(payload.stats || EMPTY_STATS);
      setSelectedOrder((current) =>
        current
          ? payload.orders?.find((order: Order) => order.id === current.id) ||
            null
          : null,
      );
      toast.success("Order status updated successfully");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update order status";
      toast.error(message);
    } finally {
      setUpdatingStatus(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch =
      order.id.toLowerCase().includes(searchLower) ||
      order.profile?.name?.toLowerCase().includes(searchLower) ||
      order.profile?.email?.toLowerCase().includes(searchLower) ||
      order.phone?.includes(searchQuery) ||
      order.mpesa_code?.toLowerCase().includes(searchLower);

    const matchesStatus =
      statusFilter === "all" ? true : order.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: OrderStatus) => {
    const styles: Record<OrderStatus, string> = {
      cancelled: "bg-red-500 text-white",
      completed: "bg-green-500 text-white",
      pending: "bg-yellow-500 text-white",
      processing: "bg-blue-500 text-white",
    };

    return <Badge className={styles[status]}>{status}</Badge>;
  };

  const getPaymentBadge = (status: PaymentStatus) => {
    const styles: Record<PaymentStatus, string> = {
      cancelled: "bg-red-100 text-red-700 border-red-200",
      failed: "bg-red-100 text-red-700 border-red-200",
      initiated: "bg-blue-100 text-blue-700 border-blue-200",
      paid: "bg-green-100 text-green-700 border-green-200",
      pending: "bg-yellow-100 text-yellow-700 border-yellow-200",
      timeout: "bg-orange-100 text-orange-700 border-orange-200",
    };

    return (
      <Badge variant="outline" className={styles[status]}>
        {status}
      </Badge>
    );
  };

  const statCards = [
    {
      color: "text-primary",
      icon: ShoppingCart,
      title: "Total Orders",
      value: stats.totalOrders,
    },
    {
      color: "text-yellow-500",
      icon: Clock,
      title: "Pending",
      value: stats.pendingOrders,
    },
    {
      color: "text-green-500",
      icon: CheckCircle,
      title: "Completed",
      value: stats.completedOrders,
    },
    {
      color: "text-blue-500",
      icon: DollarSign,
      title: "Revenue",
      value: `KSh ${stats.totalRevenue.toLocaleString()}`,
    },
  ];

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const formatDateTime = (value: string) =>
    new Date(value).toLocaleString("en-KE", {
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Orders</h1>
            <p className="text-muted-foreground">
              Manage customer orders and track payment confirmation.
            </p>
          </div>

          <div className="flex gap-2">
          <Button size="sm" onClick={() => setNewOrderOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New order (WhatsApp / walk in)
          </Button>
          <Button
            onClick={fetchOrders}
            variant="outline"
            size="sm"
            disabled={loading}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search orders..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="pl-10"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(value) =>
              setStatusFilter(value as StatusFilterType)
            }
          >
            <SelectTrigger className="w-full md:w-44">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {ORDER_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[110px]">Order ID</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="hidden md:table-cell">
                    M-Pesa Code
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">Date</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin mr-2 text-primary" />
                        <span className="text-muted-foreground">
                          Loading orders...
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center py-12 text-muted-foreground"
                    >
                      {searchQuery || statusFilter !== "all"
                        ? "No orders match your filters"
                        : "No orders found"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((order) => (
                    <TableRow key={order.id} className="hover:bg-muted/50">
                      <TableCell className="font-mono text-xs">
                        {order.id.slice(0, 8)}...
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="font-medium">
                            {order.profile?.name || "Unknown"}
                          </p>
                          <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {order.profile?.email || "No email"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        KSh {Number(order.total).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={order.status}
                          onValueChange={(value) =>
                            handleStatusChange(order.id, value)
                          }
                          disabled={updatingStatus === order.id}
                        >
                          <SelectTrigger className="w-36">
                            {updatingStatus === order.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <SelectValue />
                            )}
                          </SelectTrigger>
                          <SelectContent>
                            {ORDER_STATUS_OPTIONS.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                            <SelectItem value="delete" className="text-red-600">
                              Delete Order
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        {getPaymentBadge(order.payment_status)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {order.mpesa_code ? (
                          <Badge variant="outline" className="font-mono">
                            {order.mpesa_code}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            -
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {formatDate(order.created_at)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewOrder(order)}
                          className="hover:bg-primary/10"
                        >
                          <Eye className="h-4 w-4" />
                          <span className="sr-only">View order details</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        <Dialog
          open={!!selectedOrder}
          onOpenChange={() => {
            setSelectedOrder(null);
            setOrderItems([]);
          }}
        >
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Order Details</DialogTitle>
              <DialogDescription>
                Order #{selectedOrder?.id.slice(0, 8)}
              </DialogDescription>
            </DialogHeader>

            {selectedOrder && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-4 w-4" />
                          <span className="text-sm font-medium">
                            Customer Information
                          </span>
                        </div>
                        <div>
                          <p className="font-semibold text-lg">
                            {selectedOrder.profile?.name || "Unknown"}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {selectedOrder.profile?.email || "No email"}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="h-4 w-4" />
                          <span className="text-sm font-medium">Contact</span>
                        </div>
                        <div>
                          <p className="font-medium">
                            {selectedOrder.phone ||
                              selectedOrder.profile?.phone ||
                              "No phone number"}
                          </p>
                          {selectedOrder.customer_name ? (
                            <p className="text-sm">{selectedOrder.customer_name}</p>
                          ) : null}
                          {selectedOrder.customer_email ? (
                            <p className="text-sm text-muted-foreground">{selectedOrder.customer_email}</p>
                          ) : null}
                          {selectedOrder.delivery_county || selectedOrder.delivery_address ? (
                            <p className="mt-2 text-sm">
                              Deliver to:{" "}
                              {[selectedOrder.delivery_address, selectedOrder.delivery_county].filter(Boolean).join(", ")}
                              {selectedOrder.delivery_zone ? ` (${selectedOrder.delivery_zone.replace(/_/g, " ")})` : ""}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardContent className="pt-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">
                          Status
                        </p>
                        {getStatusBadge(selectedOrder.status)}
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">
                          Payment
                        </p>
                        {getPaymentBadge(selectedOrder.payment_status)}
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground mb-2">
                          M-Pesa Code
                        </p>
                        <p className="font-mono font-bold">
                          {selectedOrder.mpesa_code || "N/A"}
                        </p>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-muted-foreground mb-2">
                          <Calendar className="h-4 w-4" />
                          <span className="text-sm">Order Date</span>
                        </div>
                        <p className="font-medium">
                          {formatDateTime(selectedOrder.created_at)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-6 space-y-3">
                    <p className="text-sm font-medium">Record or edit payment</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedOrder.source ? `Order from: ${selectedOrder.source.replace(/_/g, " ")}. ` : ""}
                      {selectedOrder.amount_paid != null ? `Amount received: KSh ${Number(selectedOrder.amount_paid).toLocaleString()}. ` : ""}
                      {selectedOrder.notes ? `Notes: ${selectedOrder.notes}` : ""}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        aria-label="Payment method"
                      >
                        <option value="mpesa">M-Pesa</option>
                        <option value="cash">Cash</option>
                        <option value="cod">Cash on delivery</option>
                        <option value="card">Card</option>
                        <option value="bank">Bank transfer</option>
                      </select>
                      <Input
                        placeholder="M-Pesa code"
                        value={payCode}
                        onChange={(e) => setPayCode(e.target.value.toUpperCase().replace(/\s/g, ""))}
                      />
                      <Input
                        type="number"
                        min={0}
                        placeholder="Amount received"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => savePayment("paid")} disabled={savingPayment}>
                        Confirm payment
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => savePayment("pending")} disabled={savingPayment}>
                        Mark as not paid
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <div>
                  <h4 className="font-semibold mb-3 text-lg">Order Items</h4>
                  {loadingItems ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>Quantity</TableHead>
                          <TableHead>Price</TableHead>
                          <TableHead>Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {orderItems.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={4}
                              className="text-center text-muted-foreground py-6"
                            >
                              No items found
                            </TableCell>
                          </TableRow>
                        ) : (
                          orderItems.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>{item.product_name}</TableCell>
                              <TableCell>{item.quantity}</TableCell>
                              <TableCell>
                                KSh {item.price.toLocaleString()}
                              </TableCell>
                              <TableCell>
                                KSh{" "}
                                {(item.price * item.quantity).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
      <NewOrderDialog open={newOrderOpen} onOpenChange={setNewOrderOpen} onCreated={fetchOrders} />
    </AdminLayout>
  );
}
