import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getOrdersSchemaSupport } from "../../server/utils/orders-schema.js";
import { requireAdmin } from "../../server/utils/auth.js";
import {
  calculateGrowthMetrics,
  calculateRevenue,
  isRevenueEligible,
  normalizeOrderStatus,
  normalizePaymentStatus,
} from "../../server/utils/orders.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const authResult = await requireAdmin(req);
  if (!authResult.ok) {
    return res.status(authResult.status).json({ error: authResult.error });
  }

  try {
    const schemaSupport = await getOrdersSchemaSupport();
    const ordersSelect = schemaSupport.hasPaymentColumns
      ? "id, user_id, total, status, payment_status, created_at, mpesa_code"
      : "id, user_id, total, status, created_at, mpesa_code";

    const [products, users, lowStock, ordersResult] = await Promise.all([
      supabaseAdmin.from("products").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("profiles").select("*", { count: "exact", head: true }),
      supabaseAdmin
        .from("products")
        .select("*", { count: "exact", head: true })
        .lt("stock", 10),
      supabaseAdmin
        .from("orders")
        .select(ordersSelect)
        .order("created_at", { ascending: false }),
    ]);

    if (products.error) throw products.error;
    if (users.error) throw users.error;
    if (lowStock.error) throw lowStock.error;
    if (ordersResult.error) throw ordersResult.error;

    const normalizedOrders = (ordersResult.data || []).map((order) => ({
      ...order,
      payment_status: normalizePaymentStatus(order),
      status: normalizeOrderStatus(order),
      total: Number(order.total || 0),
    }));

    const recentUserIds = Array.from(
      new Set(normalizedOrders.slice(0, 5).map((order) => order.user_id).filter(Boolean)),
    );

    let recentProfiles = new Map<string, { email: string | null }>();
    if (recentUserIds.length > 0) {
      const { data: profiles, error: profilesError } = await supabaseAdmin
        .from("profiles")
        .select("id, email")
        .in("id", recentUserIds);

      if (profilesError) throw profilesError;

      recentProfiles = new Map(
        (profiles || []).map((profile) => [profile.id, { email: profile.email }]),
      );
    }

    const paidOrderIds = normalizedOrders
      .filter((order) => isRevenueEligible(order))
      .map((order) => order.id);

    let topProducts: Array<{ name: string; revenue: number; sales: number }> = [];
    if (paidOrderIds.length > 0) {
      const { data: orderItems, error: itemsError } = await supabaseAdmin
        .from("order_items")
        .select("order_id, product_name, quantity, price")
        .in("order_id", paidOrderIds);

      if (itemsError) throw itemsError;

      const productMap = new Map<string, { name: string; revenue: number; sales: number }>();
      for (const item of orderItems || []) {
        const name = item.product_name || "Unknown Product";
        const sales = Number(item.quantity || 0);
        const revenue = sales * Number(item.price || 0);
        const existing = productMap.get(name);

        productMap.set(name, {
          name,
          revenue: (existing?.revenue || 0) + revenue,
          sales: (existing?.sales || 0) + sales,
        });
      }

      topProducts = Array.from(productMap.values())
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
    }

    const growthMetrics = calculateGrowthMetrics(normalizedOrders);

    return res.status(200).json({
      recentOrders: normalizedOrders.slice(0, 5).map((order) => ({
        created_at: order.created_at,
        display_status:
          order.payment_status === "paid"
            ? order.status
            : order.payment_status === "initiated"
              ? "awaiting_payment"
              : order.payment_status,
        id: order.id,
        payment_status: order.payment_status,
        status: order.status,
        total: order.total,
        user_email: order.user_id
          ? recentProfiles.get(order.user_id)?.email || "Unknown"
          : "Guest",
      })),
      stats: {
        lowStockProducts: lowStock.count || 0,
        ordersChange: growthMetrics.ordersChange,
        pendingOrders: normalizedOrders.filter((order) => order.status === "pending").length,
        revenueOrdersCount: normalizedOrders.filter((order) => isRevenueEligible(order)).length,
        revenueChange: growthMetrics.revenueChange,
        totalOrders: normalizedOrders.length,
        totalProducts: products.count || 0,
        totalRevenue: calculateRevenue(normalizedOrders),
        totalUsers: users.count || 0,
      },
      topProducts,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[ADMIN_DASHBOARD]", message);
    return res.status(500).json({ error: "Failed to load dashboard data" });
  }
}
