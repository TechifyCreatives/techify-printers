import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireAdmin } from "../../server/utils/auth.js";
import {
  getLegacyFailureOrderUpdate,
  getLegacyPaidOrderUpdate,
  getPaidOrderUpdate,
  updateOrderPaymentState,
} from "../../server/utils/mpesa.js";
import { normalizeOrderStatus } from "../../server/utils/orders.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

const STUCK_AFTER_SECONDS = 90;
const MAX_AGE_HOURS = 24;

function getApiBase() {
  const env = (process.env.MPESA_ENV || "sandbox").toLowerCase();
  return env === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

async function getAccessToken(): Promise<string | null> {
  const consumerKey = process.env.MPESA_CONSUMER_KEY;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET;

  if (!consumerKey || !consumerSecret) {
    return null;
  }

  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
  const response = await fetch(
    `${getApiBase()}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as { access_token?: string };
  return data.access_token || null;
}

async function queryStkStatus(accessToken: string, checkoutRequestId: string) {
  const passkey = process.env.MPESA_PASSKEY!;
  const businessShortCode =
    process.env.MPESA_HEAD_OFFICE_SHORTCODE ||
    process.env.MPESA_TILL_NUMBER ||
    process.env.MPESA_SHORTCODE;

  const timestamp = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
  const password = Buffer.from(
    `${businessShortCode}${passkey}${timestamp}`,
  ).toString("base64");

  const response = await fetch(`${getApiBase()}/mpesa/stkpushquery/v1/query`, {
    body: JSON.stringify({
      BusinessShortCode: businessShortCode,
      CheckoutRequestID: checkoutRequestId,
      Password: password,
      Timestamp: timestamp,
    }),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });

  return response.json();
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const authResult = await requireAdmin(req);
    if (!authResult.ok) {
      return res.status(authResult.status).json({ error: authResult.error });
    }

    const stuckBefore = new Date(
      Date.now() - STUCK_AFTER_SECONDS * 1000,
    ).toISOString();
    const oldestAllowed = new Date(
      Date.now() - MAX_AGE_HOURS * 60 * 60 * 1000,
    ).toISOString();

    const { data: stuckOrders, error: fetchError } = await supabaseAdmin
      .from("orders")
      .select("id, status, payment_status, mpesa_checkout_request_id, payment_initiated_at")
      .in("payment_status", ["initiated", "processing"])
      .not("mpesa_checkout_request_id", "is", null)
      .lt("payment_initiated_at", stuckBefore)
      .gt("payment_initiated_at", oldestAllowed)
      .limit(50);

    if (fetchError) {
      throw fetchError;
    }

    if (!stuckOrders || stuckOrders.length === 0) {
      return res.status(200).json({ checked: 0, message: "No stuck orders", updated: 0 });
    }

    const accessToken = await getAccessToken();
    if (!accessToken) {
      return res.status(503).json({ error: "M-Pesa not configured or auth failed" });
    }

    const results: Array<{ orderId: string; outcome: string }> = [];
    let updated = 0;

    for (const order of stuckOrders) {
      try {
        const status = (await queryStkStatus(
          accessToken,
          order.mpesa_checkout_request_id!,
        )) as Record<string, unknown>;
        const resultCode = Number(status.ResultCode ?? status.errorCode ?? 1);

        if (resultCode === 0) {
          const { error: updateError } = await updateOrderPaymentState({
            legacyFallback: getLegacyPaidOrderUpdate(order.status),
            orderId: order.id,
            update: getPaidOrderUpdate(order.status),
          });

          if (updateError) {
            throw updateError;
          }

          updated += 1;
          results.push({ orderId: order.id.slice(0, 8), outcome: "paid" });
          continue;
        }

        const paymentStatus = getFailureStatus(resultCode);
        const resultDesc =
          typeof status.ResultDesc === "string" && status.ResultDesc.trim()
            ? status.ResultDesc.trim()
            : "Reconciled via STK query";

        const normalizedStatus = normalizeOrderStatus(order);

        const nextStatus =
          normalizedStatus === "cancelled"
            ? "cancelled"
            : normalizedStatus === "completed"
              ? "completed"
              : "pending";
        const { error: updateError } = await updateOrderPaymentState({
          legacyFallback: getLegacyFailureOrderUpdate({
            paymentFailureReason: resultDesc,
            paymentStatus,
            status: nextStatus,
          }),
          orderId: order.id,
          update: {
            payment_failed_at: new Date().toISOString(),
            payment_failure_reason: resultDesc,
            payment_status: paymentStatus,
            status: nextStatus,
          },
        });

        if (updateError) {
          throw updateError;
        }

        updated += 1;
        results.push({
          orderId: order.id.slice(0, 8),
          outcome: paymentStatus,
        });
      } catch (error) {
        console.error("[MPESA_RECONCILE]", order.id.slice(0, 8), error);
        results.push({ orderId: order.id.slice(0, 8), outcome: "error" });
      }
    }

    return res.status(200).json({
      checked: stuckOrders.length,
      results,
      updated,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[MPESA_RECONCILE]", message);
    return res.status(500).json({ error: message });
  }
}
