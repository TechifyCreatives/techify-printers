import type { VercelRequest, VercelResponse } from "@vercel/node";
import { normalizeOrderStatus, normalizePaymentStatus } from "../../server/utils/orders.js";
import {
  OrdersPaymentSchemaError,
  getOrdersSchemaSupport,
} from "../../server/utils/orders-schema.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const checkoutRequestId = req.query.checkoutRequestId as string | undefined;
    const orderId = req.query.orderId as string | undefined;

    if (!checkoutRequestId && !orderId) {
      return res.status(400).json({ error: "Missing checkoutRequestId or orderId" });
    }

    const schemaSupport = await getOrdersSchemaSupport();
    if (checkoutRequestId && !schemaSupport.hasPaymentColumns) {
      throw new OrdersPaymentSchemaError(schemaSupport.missingColumns);
    }

    let query = supabaseAdmin
      .from("orders")
      .select(
        schemaSupport.hasPaymentColumns
          ? "id, status, payment_status, mpesa_code"
          : "id, status, mpesa_code",
      );

    if (checkoutRequestId) {
      query = query.eq("mpesa_checkout_request_id", checkoutRequestId);
    } else if (orderId) {
      query = query.eq("id", orderId);
    }

    const { data: order, error } = await query.maybeSingle();
    if (error) {
      throw error;
    }

    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    return res.status(200).json({
      id: order.id,
      mpesaCode: order.mpesa_code,
      paymentStatus: normalizePaymentStatus(order),
      status: normalizeOrderStatus(order),
    });
  } catch (error) {
    if (error instanceof OrdersPaymentSchemaError) {
      return res.status(503).json({
        error: error.message,
        missingColumns: error.missingColumns,
      });
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[MPESA_STATUS]", message);
    return res.status(500).json({ error: "Internal server error" });
  }
}
