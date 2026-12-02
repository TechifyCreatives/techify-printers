import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  DollarSign,
  Loader2,
  Package,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { DashboardStats } from "@/components/admin/DashboardStats";
import { RecentOrders } from "@/components/admin/RecentOrders";
import { TopProducts } from "@/components/admin/TopProducts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { getApiErrorMessage, readApiResponse } from "@/lib/api";
import { toast } from "sonner";

type RecentOrder = {
  created_at: string;
  display_status: string;
  id: string;
  payment_status: string;
  status: string;
  total: number;
  user_email: string;
};

type TopProduct = {
  name: string;
  revenue: number;
  sales: number;
};

type AdminStats = {
  lowStockProducts: number;
  ordersChange: number;
  pendingOrders: number;
  revenueChange: number;
  revenueOrdersCount: number;
  totalOrders: number;
  totalProducts: number;
  totalRevenue: number;
  totalUsers: number;
};

type DashboardPayload = {
  recentOrders: RecentOrder[];
  stats: AdminStats;
  topProducts: TopProduct[];
};

type StatCard = {
  change?: number;
  color: string;
  icon: LucideIcon;
  title: string;
  trend?: "down" | "up";
  value: number | string;
};

const EMPTY_STATS: AdminStats = {
  lowStockProducts: 0,
  ordersChange: 0,
  pendingOrders: 0,
  revenueChange: 0,
  revenueOrdersCount: 0,
  totalOrders: 0,
  totalProducts: 0,
  totalRevenue: 0,
  totalUsers: 0,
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
  };
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats>(EMPTY_STATS);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      setError(null);
      const headers = await getAdminHeaders();
      const response = await fetch("/api/admin/dashboard", {
        headers,
        method: "GET",
      });

      const payload = (await readApiResponse<Partial<DashboardPayload>>(
        response,
        "Failed to load dashboard data",
      )) as Partial<DashboardPayload> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(getApiErrorMessage(payload, "Failed to load dashboard data"));
      }

      setStats(payload.stats || EMPTY_STATS);
      setRecentOrders(payload.recentOrders || []);
      setTopProducts(payload.topProducts || []);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to load dashboard data. Please try refreshing the page.";
      console.error(message);
      setError(message);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const channel = supabase
      .channel("admin-dashboard-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => {
          fetchDashboard();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          fetchDashboard();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchDashboard]);

  const calculateAverageOrderValue = () => {
    if (stats.revenueOrdersCount === 0) {
      return 0;
    }

    return Math.round(stats.totalRevenue / stats.revenueOrdersCount);
  };

  const statCards: StatCard[] = [
    {
      change: stats.revenueChange,
      color: "text-primary",
      icon: DollarSign,
      title: "Total Revenue",
      trend: stats.revenueChange >= 0 ? "up" : "down",
      value: `KSh ${stats.totalRevenue.toLocaleString()}`,
    },
    {
      change: stats.ordersChange,
      color: "text-secondary",
      icon: ShoppingCart,
      title: "Total Orders",
      trend: stats.ordersChange >= 0 ? "up" : "down",
      value: stats.totalOrders,
    },
    {
      color: "text-accent",
      icon: Package,
      title: "Total Products",
      value: stats.totalProducts,
    },
    {
      color: "text-muted-foreground",
      icon: Users,
      title: "Total Users",
      value: stats.totalUsers,
    },
  ];

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground">Loading dashboard...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="animate-fade-in">
          <h1 className="text-2xl md:text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome to Techify Admin Panel
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <DashboardStats statCards={statCards} />

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
          <Card className="col-span-full lg:col-span-4 animate-slide-up">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Quick Stats
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div className="space-y-2 p-4 rounded-lg bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-900">
                <p className="text-sm text-muted-foreground font-medium">
                  Pending Orders
                </p>
                <p className="text-3xl font-bold text-yellow-600 dark:text-yellow-500">
                  {stats.pendingOrders}
                </p>
                {stats.pendingOrders > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Requires attention
                  </p>
                )}
              </div>

              <div className="space-y-2 p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900">
                <p className="text-sm text-muted-foreground font-medium">
                  Low Stock Items
                </p>
                <p className="text-3xl font-bold text-red-600 dark:text-red-500">
                  {stats.lowStockProducts}
                </p>
                {stats.lowStockProducts > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Restock needed
                  </p>
                )}
              </div>

              <div className="space-y-2 p-4 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900">
                <p className="text-sm text-muted-foreground font-medium">
                  Avg. Order Value
                </p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-500">
                  KSh {calculateAverageOrderValue().toLocaleString()}
                </p>
                {stats.revenueOrdersCount > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Based on paid, valid orders
                  </p>
                )}
              </div>

              <div
                className={`space-y-2 p-4 rounded-lg ${
                  stats.revenueChange >= 0
                    ? "bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900"
                    : "bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900"
                }`}
              >
                <p className="text-sm text-muted-foreground font-medium">
                  Revenue Growth
                </p>
                <p
                  className={`text-3xl font-bold flex items-center gap-2 ${
                    stats.revenueChange >= 0
                      ? "text-green-600 dark:text-green-500"
                      : "text-red-600 dark:text-red-500"
                  }`}
                >
                  {stats.revenueChange >= 0 ? (
                    <TrendingUp className="h-6 w-6" />
                  ) : (
                    <TrendingDown className="h-6 w-6" />
                  )}
                  {Math.abs(stats.revenueChange).toFixed(1)}%
                </p>
                <p className="text-xs text-muted-foreground">
                  vs. last 30 days
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="col-span-full lg:col-span-3">
            <TopProducts products={topProducts} />
          </div>
        </div>

        <RecentOrders orders={recentOrders} />

        <div className="text-sm text-muted-foreground text-center pb-4">
          Last updated:{" "}
          {new Date().toLocaleString("en-KE", {
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </div>
      </div>
    </AdminLayout>
  );
}
