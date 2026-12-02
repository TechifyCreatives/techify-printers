import type { VercelRequest, VercelResponse } from "@vercel/node";
import { OrdersPaymentSchemaError } from "../../server/utils/orders-schema.js";
import { requireUser } from "../../server/utils/auth.js";
import { startStkPushForOrder } from "../../server/utils/mpesa.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

/**
 * POST /api/mpesa/stkpush
 *
 * Initiates an M-Pesa STK Push for an existing order.
 * Auth: requires a valid authenticated user session (NOT admin-only).
 * The user must own the order they are paying for.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const requestId = Date.now().toString(36);

  try {
    // ── Auth: any authenticated user (not admin-only) ─────────────────────────
    const authResult = await requireUser(req);
    if (!authResult.ok) {
      return res.status(authResult.status).json({ error: authResult.error });
    }

    const { amount, orderId, phone } = req.body || {};

    if (!orderId || typeof orderId !== "string") {
      return res.status(400).json({ error: "Invalid order ID" });
    }

    if (!phone || typeof phone !== "string" || !/^\+?[0-9]{10,13}$/.test(phone)) {
      return res.status(400).json({
        error: "Invalid phone number format. Use 0712345678 or 254712345678",
      });
    }

    if (typeof amount !== "number" || amount <= 0 || amount > 500000) {
      return res.status(400).json({
        error: "Invalid amount (must be between 1 and 500000)",
      });
    }

    // ── Ownership check: user must own the order ──────────────────────────────
    const { data: orderOwner, error: ownerError } = await supabaseAdmin
      .from("orders")
      .select("user_id")
      .eq("id", orderId)
      .maybeSingle();

    if (ownerError) {
      console.error(`[STK:${requestId}] Ownership check failed:`, ownerError.message);
      return res.status(500).json({ error: "Failed to verify order ownership" });
    }

    if (!orderOwner) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (orderOwner.user_id !== authResult.user.id) {
      return res.status(403).json({ error: "You do not have permission to pay for this order" });
    }

    const result = await startStkPushForOrder({
      amount,
      orderId,
      phone,
      req,
      requestId,
    });

    if (!result.success) {
      return res.status(result.status).json({
        error: result.error,
        responseCode: result.responseCode,
      });
    }

    return res.status(200).json({
      alreadyPaid: !!result.alreadyPaid,
      checkoutRequestId: result.checkoutRequestId,
      duplicate: !!result.duplicate,
      message: result.message,
      orderId: result.orderId,
      paymentStatus: result.paymentStatus,
      success: true,
    });
  } catch (error) {
    if (error instanceof OrdersPaymentSchemaError) {
      return res.status(503).json({
        error: error.message,
        missingColumns: error.missingColumns,
      });
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`[STK:${requestId}]`, message);
    return res.status(500).json({ error: "Failed to initiate M-Pesa payment" });
  }
}
