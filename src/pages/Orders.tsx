import { imageFallback, optimizedImage } from "@/lib/image";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Calendar, DollarSign, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SEO } from "@/components/SEO";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

interface OrderItem {
  id: string;
  price: number;
  product_id: string;
  product_name?: string;
  products?: {
    id: string;
    images?: string[];
    name: string;
  };
  quantity: number;
}

interface Order {
  created_at: string;
  id: string;
  mpesa_code?: string;
  order_items?: OrderItem[];
  payment_status?: string | null;
  phone?: string;
  status: string;
  total: number;
}

function getOrderStatusPresentation(order: Order) {
  if (order.status === "cancelled") {
    return { className: "bg-red-500", label: "Cancelled" };
  }

  switch (order.payment_status) {
    case "initiated":
    case "processing":
      return { className: "bg-blue-500", label: "Awaiting Payment" };
    case "failed":
      return { className: "bg-red-500", label: "Payment Failed" };
    case "cancelled":
      return { className: "bg-red-500", label: "Payment Cancelled" };
    case "timeout":
      return { className: "bg-orange-500", label: "Payment Timed Out" };
    case "completed":
      return { className: "bg-green-500", label: "Completed" };
    default:
      break;
  }

  if (order.status === "completed") {
    return { className: "bg-green-500", label: "Completed" };
  }

  if (order.status === "processing") {
    return { className: "bg-blue-500", label: "Processing" };
  }

  return { className: "bg-yellow-500", label: "Pending" };
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const fetchOrders = async (userId: string) => {
      const ordersResponse = await supabase
        .from("orders")
        .select(
          "id, created_at, total, status, payment_status, phone, mpesa_code, user_id",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      const ordersData = ordersResponse.data || [];
      const ordersWithItems = await Promise.all(
        ordersData.map(async (order) => {
          const itemsResponse = await supabase
            .from("order_items")
            .select("id, order_id, quantity, price, product_id, product_name")
            .eq("order_id", order.id);

          const items = itemsResponse.data || [];
          const itemsWithProducts = await Promise.all(
            items.map(async (item) => {
              const productResponse = await supabase
                .from("products")
                .select("id, name, images")
                .eq("id", item.product_id)
                .maybeSingle();

              return {
                ...item,
                products: productResponse.data || undefined,
              };
            }),
          );

          return {
            created_at: order.created_at,
            id: order.id,
            mpesa_code: order.mpesa_code || undefined,
            order_items: itemsWithProducts,
            payment_status: order.payment_status,
            phone: order.phone || undefined,
            status: order.status,
            total: Number(order.total || 0),
          };
        }),
      );

      if (isMounted) {
        setOrders(ordersWithItems);
        setLoading(false);
      }
    };

    const initialize = async () => {
      const sessionResponse = await supabase.auth.getSession();
      const session = sessionResponse.data.session;

      if (!session) {
        navigate("/auth");
        return;
      }

      await fetchOrders(session.user.id);

      const channel = supabase
        .channel(`user-orders-${session.user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            filter: `user_id=eq.${session.user.id}`,
            schema: "public",
            table: "orders",
          },
          () => {
            fetchOrders(session.user.id);
          },
        )
        .subscribe();

      return channel;
    };

    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    initialize().then((channel) => {
      activeChannel = channel || null;
    });

    return () => {
      isMounted = false;
      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
      }
    };
  }, [navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <SEO
        title="My Orders"
        description="Track your orders and view order history. Check payment status and delivery information."
        keywords="orders, order history, track order, order status"
      />
      <Navbar />

      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-bold">My Orders</h1>
            <p className="text-muted-foreground">
              Track and manage your orders
            </p>
          </div>

          {orders.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No orders yet</h3>
                <p className="text-muted-foreground">
                  Start shopping to see your orders here
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const statusPresentation = getOrderStatusPresentation(order);

                return (
                  <Card key={order.id}>
                    <CardHeader>
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <CardTitle className="text-lg">
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </CardTitle>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              {format(new Date(order.created_at), "PPP")}
                            </span>
                            <span className="flex items-center gap-1">
                              <DollarSign className="h-4 w-4" />
                              KSh {Number(order.total).toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <Badge className={statusPresentation.className}>
                          {statusPresentation.label}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {order.order_items?.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-4 pb-3 border-b last:border-0 last:pb-0"
                          >
                            {item.products?.images && item.products.images.length > 0 && (
                              <img
                                src={optimizedImage(item.products.images[0], 320)} onError={imageFallback(item.products.images[0])}
                                alt={item.products.name}
                                className="w-16 h-16 object-cover rounded"
                              />
                            )}
                            <div className="flex-1">
                              <p className="font-medium">
                                {item.product_name || item.products?.name}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Quantity: {item.quantity}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold">
                                KSh {Number(item.price).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {order.mpesa_code && (
                        <div className="mt-4 pt-4 border-t">
                          <p className="text-sm font-medium mb-1">M-Pesa Code:</p>
                          <p className="text-sm text-muted-foreground">
                            {order.mpesa_code}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
