import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getOrdersSchemaSupport } from "../../server/utils/orders-schema.js";
import { requireAdmin } from "../../server/utils/auth.js";
import {
  buildOrderStats,
  normalizeOrderStatus,
  normalizePaymentStatus,
  ORDER_STATUSES,
} from "../../server/utils/orders.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

type ProfileRow = {
  email: string | null;
  id: string;
  name: string | null;
  phone: string | null;
};

async function fetchOrdersPayload() {
  const schemaSupport = await getOrdersSchemaSupport();
  const ordersSelect = schemaSupport.hasPaymentColumns
    ? "*"
    : "id, user_id, total, status, created_at, mpesa_code, phone";

  const { data: ordersData, error: ordersError } = await supabaseAdmin
    .from("orders")
    .select(ordersSelect)
    .order("created_at", { ascending: false });

  if (ordersError) {
    throw ordersError;
  }

  const userIds = Array.from(
    new Set((ordersData || []).map((order) => order.user_id).filter(Boolean)),
  );

  let profilesMap = new Map<string, ProfileRow>();
  if (userIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from("profiles")
      .select("id, name, email, phone")
      .in("id", userIds);

    if (profilesError) {
      throw profilesError;
    }

    profilesMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
  }

  const normalizedOrders = (ordersData || []).map((order) => ({
    ...order,
    payment_status: normalizePaymentStatus(order),
    profile: order.user_id ? profilesMap.get(order.user_id) || null : null,
    status: normalizeOrderStatus(order),
    total: Number(order.total || 0),
  }));

  return {
    orders: normalizedOrders,
    stats: buildOrderStats(normalizedOrders),
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const authResult = await requireAdmin(req);
  if (!authResult.ok) {
    return res.status(authResult.status).json({ error: authResult.error });
  }

  try {
    if (req.method === "GET") {
      return res.status(200).json(await fetchOrdersPayload());
    }


    if (req.method === "POST") {
      // Manual order: WhatsApp, phone call or walk in. Prices are taken from the products table.
      const body = req.body || {};
      const clean = (value: unknown, max = 200) =>
        typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
      const customerName = clean(body.customerName, 120);
      const phone = clean(body.phone, 20);
      const items = Array.isArray(body.items) ? body.items : [];
      if (!customerName || !phone) {
        return res.status(400).json({ error: "Enter the customer's name and phone number" });
      }
      if (items.length === 0) {
        return res.status(400).json({ error: "Add at least one product" });
      }
      const ids = items.map((item: { id?: string }) => String(item.id || ""));
      const { data: productRows, error: productError } = await supabaseAdmin
        .from("products")
        .select("id, name, price, discount_price")
        .in("id", ids);
      if (productError) throw productError;
      const byId = new Map((productRows || []).map((row) => [row.id, row]));
      const lines = items
        .map((item: { id?: string; quantity?: number; price?: number }) => {
          const product = byId.get(String(item.id || ""));
          if (!product) return null;
          const quantity = Math.max(1, Math.min(100, Math.round(Number(item.quantity) || 1)));
          const listPrice = Number(product.discount_price || product.price || 0);
          const agreedPrice = Number(item.price);
          const price = agreedPrice > 0 ? agreedPrice : listPrice;
          return { product, quantity, price };
        })
        .filter(Boolean) as { product: { id: string; name: string }; quantity: number; price: number }[];
      if (lines.length === 0) {
        return res.status(400).json({ error: "Products not found" });
      }
      const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
      const deliveryFee = Math.max(0, Number(body.deliveryFee) || 0);
      const total = subtotal + deliveryFee;
      const paid = Boolean(body.paid);
      const now = new Date().toISOString();
      const mpesaCode = clean(body.mpesaCode, 20)?.toUpperCase() || null;
      const amountPaid = body.amountPaid !== undefined && body.amountPaid !== "" ? Number(body.amountPaid) : paid ? total : null;

      const { data: order, error: orderError } = await supabaseAdmin
        .from("orders")
        .insert({
          user_id: null,
          phone,
          customer_name: customerName,
          customer_email: clean(body.email, 200),
          delivery_county: clean(body.county, 60),
          delivery_address: clean(body.address, 300),
          delivery_fee: deliveryFee,
          subtotal,
          total,
          source: clean(body.source, 20) || "whatsapp",
          payment_method: clean(body.paymentMethod, 20) || "mpesa",
          amount_paid: amountPaid,
          notes: clean(body.notes, 1000),
          mpesa_code: mpesaCode,
          payment_status: paid ? "paid" : "pending",
          payment_confirmed_at: paid ? now : null,
          status: paid ? "processing" : "pending",
          checkout_session_id: "manual-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        })
        .select("id")
        .single();
      if (orderError) throw orderError;

      const { error: itemsError } = await supabaseAdmin.from("order_items").insert(
        lines.map((line) => ({
          order_id: order.id,
          product_id: line.product.id,
          product_name: line.product.name,
          quantity: line.quantity,
          price: line.price,
        })),
      );
      if (itemsError) throw itemsError;

      return res.status(200).json({ ...(await fetchOrdersPayload()), createdOrderId: order.id, total });
    }

    if (req.method === "PATCH" && (req.body || {}).action === "payment") {
      // Manual payment confirmation (M-Pesa code, cash, card) by an admin.
      const body = req.body || {};
      const orderId = typeof body.orderId === "string" ? body.orderId : "";
      if (!orderId) return res.status(400).json({ error: "Missing order id" });
      const paid = body.paymentStatus === "paid";
      const code = typeof body.mpesaCode === "string" ? body.mpesaCode.trim().toUpperCase().slice(0, 20) : "";
      const method = typeof body.paymentMethod === "string" ? body.paymentMethod.slice(0, 20) : null;
      if (paid && method === "mpesa" && !/^[A-Z0-9]{8,12}$/.test(code)) {
        return res.status(400).json({ error: "Enter a valid M-Pesa code, for example TK12ABC3XY" });
      }
      const { data: existing, error: existingError } = await supabaseAdmin
        .from("orders")
        .select("id, status, total")
        .eq("id", orderId)
        .maybeSingle();
      if (existingError) throw existingError;
      if (!existing) return res.status(404).json({ error: "Order not found" });
      const update: Record<string, unknown> = {
        payment_status: paid ? "paid" : "pending",
        payment_method: method,
        mpesa_code: code || null,
        amount_paid: body.amountPaid !== undefined && body.amountPaid !== "" ? Number(body.amountPaid) : paid ? existing.total : null,
        payment_confirmed_at: paid ? new Date().toISOString() : null,
      };
      if (paid && existing.status === "pending") update.status = "processing";
      if (typeof body.notes === "string") update.notes = body.notes.slice(0, 1000);
      const { error: updateError } = await supabaseAdmin.from("orders").update(update).eq("id", orderId);
      if (updateError) throw updateError;
      return res.status(200).json(await fetchOrdersPayload());
    }

    if (req.method === "PATCH") {
      const schemaSupport = await getOrdersSchemaSupport();
      const { orderId, status } = req.body || {};
      if (!orderId || typeof orderId !== "string") {
        return res.status(400).json({ error: "Missing order id" });
      }

      if (!status || typeof status !== "string" || !ORDER_STATUSES.includes(status as never)) {
        return res.status(400).json({ error: "Invalid order status" });
      }

      const { data: existingOrder, error: existingOrderError } = await supabaseAdmin
        .from("orders")
        .select(
          schemaSupport.hasPaymentColumns
            ? "id, status, payment_status, mpesa_code"
            : "id, status, mpesa_code",
        )
        .eq("id", orderId)
        .maybeSingle();

      if (existingOrderError) {
        throw existingOrderError;
      }

      if (!existingOrder) {
        return res.status(404).json({ error: "Order not found" });
      }

      const paymentStatus = normalizePaymentStatus(existingOrder);
      if (
        paymentStatus !== "paid" &&
        (status === "processing" || status === "completed")
      ) {
        return res.status(400).json({
          error: "Unpaid orders cannot be moved to processing or completed.",
        });
      }

      const { error: updateError } = await supabaseAdmin
        .from("orders")
        .update({ status })
        .eq("id", orderId);

      if (updateError) {
        throw updateError;
      }

      return res.status(200).json(await fetchOrdersPayload());
    }

    if (req.method === "DELETE") {
      const { orderId } = req.body || {};
      if (!orderId || typeof orderId !== "string") {
        return res.status(400).json({ error: "Missing order id" });
      }

      const { error: deleteError } = await supabaseAdmin
        .from("orders")
        .delete()
        .eq("id", orderId);

      if (deleteError) {
        throw deleteError;
      }

      return res.status(200).json(await fetchOrdersPayload());
    }

    return res.status(405).json({ error: "Method Not Allowed" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[ADMIN_ORDERS]", message);
    return res.status(500).json({ error: "Failed to manage orders" });
  }
}
