import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  getLegacyFailureOrderUpdate,
  getLegacyPaidOrderUpdate,
  getPaidOrderUpdate,
  updateOrderPaymentState,
} from "../../server/utils/mpesa.js";
import { normalizePaymentStatus, normalizeOrderStatus } from "../../server/utils/orders.js";
import {
  OrdersPaymentSchemaError,
  requireOrdersPaymentSchema,
} from "../../server/utils/orders-schema.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

const MPESA_IP_WHITELIST = [
  "196.201.214.",
  "196.201.212.",
  "196.201.213.",
  "41.215.127.",
];

function isValidMpesaSource(req: VercelRequest): boolean {
  const forwardedFor = req.headers["x-forwarded-for"];
  const remoteAddress =
    typeof forwardedFor === "string"
      ? forwardedFor.split(",")[0].trim()
      : req.socket?.remoteAddress || "";

  const isProduction =
    (process.env.MPESA_ENV || "sandbox").toLowerCase() === "production";

  if (!isProduction) {
    return true;
  }

  return MPESA_IP_WHITELIST.some((prefix) => remoteAddress.startsWith(prefix));
}

function getFailureStatus(resultCode: number) {
  if (resultCode === 1032) {
    return "cancelled";
  }

  if (resultCode === 1037) {
    return "timeout";
  }

  return "failed";
}

function extractReceiptNumber(items: Array<{ Name?: string; Value?: string | number }>) {
  const rawValue = items.find((item) => item.Name === "MpesaReceiptNumber")?.Value;
  return rawValue ? String(rawValue) : null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ResultCode: 1, ResultDesc: "Method Not Allowed" });
  }

  const callbackId = Date.now().toString(36);

  try {
    if (!isValidMpesaSource(req)) {
      return res.status(403).json({ ResultCode: 1, ResultDesc: "Unauthorized source" });
    }

    await requireOrdersPaymentSchema();

    const stkCallback = req.body?.Body?.stkCallback;
    if (!stkCallback) {
      return res.status(400).json({ ResultCode: 1, ResultDesc: "Invalid payload structure" });
    }

    const checkoutRequestId = stkCallback.CheckoutRequestID;
    if (!checkoutRequestId || typeof checkoutRequestId !== "string") {
      return res.status(400).json({ ResultCode: 1, ResultDesc: "Invalid checkout request ID" });
    }

    const { data: existingOrder, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, status, payment_status, mpesa_code")
      .eq("mpesa_checkout_request_id", checkoutRequestId)
      .maybeSingle();

    if (orderError) {
      throw orderError;
    }

    if (!existingOrder) {
      return res.status(404).json({ ResultCode: 1, ResultDesc: "Order not found" });
    }

    if (normalizePaymentStatus(existingOrder) === "paid") {
      return res.status(200).json({ ResultCode: 0, ResultDesc: "Already completed" });
    }

    const resultCode = Number(stkCallback.ResultCode ?? 1);
    const resultDesc =
      typeof stkCallback.ResultDesc === "string" && stkCallback.ResultDesc.trim()
        ? stkCallback.ResultDesc.trim()
        : "No M-Pesa callback description provided";

    if (resultCode === 0) {
      const metadataItems = Array.isArray(stkCallback.CallbackMetadata?.Item)
        ? stkCallback.CallbackMetadata.Item
        : [];
      const receiptNumber = extractReceiptNumber(metadataItems);

      const paidUpdate = {
        ...getPaidOrderUpdate(existingOrder.status),
        mpesa_code: receiptNumber || existingOrder.mpesa_code || null,
      };
      const { error: updateError, usedLegacyFallback } =
        await updateOrderPaymentState({
          legacyFallback: {
            ...getLegacyPaidOrderUpdate(existingOrder.status),
            mpesa_code: receiptNumber || existingOrder.mpesa_code || null,
          },
          orderId: existingOrder.id,
          update: paidUpdate,
        });

      if (updateError) {
        throw updateError;
      }

      if (usedLegacyFallback) {
        console.warn(
          `[CB:${callbackId}] Applied legacy paid-state fallback for order ${existingOrder.id.slice(
            0,
            8,
          )}.`,
        );
      }

      console.log(
        `[CB:${callbackId}] Paid order ${existingOrder.id.slice(0, 8)} with receipt ${
          receiptNumber || "N/A"
        }`,
      );

      return res.status(200).json({ ResultCode: 0, ResultDesc: "Success" });
    }

    const paymentStatus = getFailureStatus(resultCode);
    const normalizedStatus = normalizeOrderStatus(existingOrder);
    const fallbackStatus =
      normalizedStatus === "cancelled"
        ? "cancelled"
        : normalizedStatus === "completed"
          ? "completed"
          : "pending";

    const failureUpdate = {
      payment_failed_at: new Date().toISOString(),
      payment_failure_reason: resultDesc,
      payment_status: paymentStatus,
      status: fallbackStatus,
    };
    const { error: updateError, usedLegacyFallback } =
      await updateOrderPaymentState({
        legacyFallback: getLegacyFailureOrderUpdate({
          paymentFailureReason: resultDesc,
          paymentStatus,
          status: fallbackStatus,
        }),
        orderId: existingOrder.id,
        update: failureUpdate,
      });

    if (updateError) {
      throw updateError;
    }

    if (usedLegacyFallback) {
      console.warn(
        `[CB:${callbackId}] Applied legacy failure-state fallback for order ${existingOrder.id.slice(
          0,
          8,
        )}.`,
      );
    }

    console.log(
      `[CB:${callbackId}] Payment ${paymentStatus} for order ${existingOrder.id.slice(0, 8)} (${resultDesc})`,
    );

    return res.status(200).json({ ResultCode: 0, ResultDesc: "Success" });
  } catch (error) {
    if (error instanceof OrdersPaymentSchemaError) {
      console.error(`[CB:${callbackId}]`, error.message);
      return res.status(503).json({ ResultCode: 1, ResultDesc: error.message });
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`[CB:${callbackId}]`, message);
    return res.status(500).json({ ResultCode: 1, ResultDesc: "Internal server error" });
  }
}
