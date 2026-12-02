import type { VercelRequest } from "@vercel/node";
import { requireOrdersPaymentSchema } from "./orders-schema.js";
import { supabaseAdmin } from "./supabase.js";
import {
  normalizeOrderStatus,
  normalizePaymentStatus,
  toNumericAmount,
  type OrderStatus,
  type PaymentStatus,
} from "./orders.js";

const REQUIRED_MPESA_ENVS = [
  "MPESA_CONSUMER_KEY",
  "MPESA_CONSUMER_SECRET",
  "MPESA_PASSKEY",
] as const;

const ACTIVE_STK_WINDOW_MS = 90 * 1000;

type MpesaConfigError = {
  ok: false;
  error: string;
  missing?: string[];
  status: number;
};

type MpesaConfigSuccess = {
  apiBase: string;
  businessShortCode: string;
  callbackUrl: string;
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  passwordShortcode: string;
  transactionType: "CustomerBuyGoodsOnline" | "CustomerPayBillOnline";
};

type StartStkSuccess = {
  success: true;
  alreadyPaid?: boolean;
  checkoutRequestId: string | null;
  duplicate?: boolean;
  message: string;
  orderId: string;
  paymentStatus: PaymentStatus;
};

type StartStkFailure = {
  error: string;
  responseCode?: string;
  status: number;
  success: false;
};

export type StartStkResult = StartStkSuccess | StartStkFailure;
type OrderPaymentStateUpdate = Record<string, unknown> & {
  payment_status?: string | null;
  status?: string | null;
};

function validateMpesaEnv(): { ok: true } | { ok: false; missing: string[] } {
  const missing = REQUIRED_MPESA_ENVS.filter((key) => !process.env[key]);
  if (!process.env.MPESA_SHORTCODE && !process.env.MPESA_TILL_NUMBER) {
    missing.push("MPESA_SHORTCODE or MPESA_TILL_NUMBER");
  }

  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

function getHeaderValue(
  headers: VercelRequest["headers"],
  name: string,
): string | null {
  const values = headers[name];
  if (Array.isArray(values)) {
    return values[0] ?? null;
  }

  return typeof values === "string" ? values : null;
}

export function resolvePublicBaseUrl(
  req: Pick<VercelRequest, "headers">,
): string {
  if (process.env.PUBLIC_URL) {
    return process.env.PUBLIC_URL;
  }

  const forwardedProto = getHeaderValue(req.headers, "x-forwarded-proto");
  const forwardedHost = getHeaderValue(req.headers, "x-forwarded-host");
  const host =
    forwardedHost || getHeaderValue(req.headers, "host") || "localhost:3000";

  if (forwardedProto && host) {
    return `${forwardedProto.split(",")[0].trim()}://${host}`;
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return `http://${host}`;
}

function getBaseUrl(req: VercelRequest): string {
  return resolvePublicBaseUrl(req);
}

function buildCallbackUrl(req: VercelRequest): string {
  return `${getBaseUrl(req).replace(/\/$/, "")}/api/mpesa/callback`;
}

function isPublicCallbackUrl(url: string): boolean {
  return /^https:\/\//i.test(url) && !/localhost|127\.0\.0\.1/i.test(url);
}

function buildTimestamp(): string {
  return new Date()
    .toISOString()
    .replace(/[^0-9]/g, "")
    .slice(0, 14);
}

export function normalizeMpesaPhone(phone: string): string {
  let formatted = phone.replace(/\+/g, "").replace(/\s/g, "");

  if (formatted.startsWith("0")) {
    formatted = `254${formatted.slice(1)}`;
  } else if (!formatted.startsWith("254")) {
    formatted = `254${formatted}`;
  }

  return formatted;
}

function buildMpesaConfig(
  req: VercelRequest,
  requestId: string,
): MpesaConfigError | MpesaConfigSuccess {
  const envCheck = validateMpesaEnv();
  if (!envCheck.ok) {
    return {
      ok: false,
      error: "M-Pesa is not configured. Missing required secrets.",
      missing: envCheck.missing,
      status: 503,
    };
  }

  const mpesaEnv = (process.env.MPESA_ENV || "sandbox").toLowerCase();
  const consumerKey = process.env.MPESA_CONSUMER_KEY!;
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET!;
  const passkey = process.env.MPESA_PASSKEY!;
  const shortcode = process.env.MPESA_SHORTCODE;
  const tillNumber = process.env.MPESA_TILL_NUMBER;

  let useTillNumber = !!tillNumber;
  if (useTillNumber && mpesaEnv !== "production") {
    console.warn(
      `[STK:${requestId}] MPESA_TILL_NUMBER is set in ${mpesaEnv}; falling back to paybill mode for sandbox compatibility.`,
    );
    useTillNumber = false;
  }

  if (!shortcode && !useTillNumber) {
    return {
      ok: false,
      error: "No valid MPESA_SHORTCODE available for sandbox mode.",
      status: 503,
    };
  }

  const businessShortCode = (useTillNumber ? tillNumber : shortcode)!;
  const passwordShortcode =
    process.env.MPESA_HEAD_OFFICE_SHORTCODE || businessShortCode;
  const callbackUrl = buildCallbackUrl(req);
  console.log(
    `[STK:${requestId}] Using M-Pesa config for ${mpesaEnv}: businessShortCode=${businessShortCode}, callbackUrl=${callbackUrl}, transactionType=${useTillNumber ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline"}`,
  );

  if (!isPublicCallbackUrl(callbackUrl)) {
    return {
      ok: false,
      error:
        "M-Pesa checkout needs a public HTTPS callback URL. Set PUBLIC_URL to your ngrok or Cloudflare Tunnel URL before testing STK Push locally.",
      status: 503,
    };
  }

  return {
    apiBase:
      mpesaEnv === "production"
        ? "https://api.safaricom.co.ke"
        : "https://sandbox.safaricom.co.ke",
    businessShortCode,
    callbackUrl,
    consumerKey,
    consumerSecret,
    passkey,
    passwordShortcode,
    transactionType: useTillNumber
      ? "CustomerBuyGoodsOnline"
      : "CustomerPayBillOnline",
  };
}

export function buildStkPushPayload({
  amount,
  config,
  formattedPhone,
  orderId,
  password,
  timestamp,
}: {
  amount: number;
  config: MpesaConfigSuccess;
  formattedPhone: string;
  orderId: string;
  password: string;
  timestamp: string;
}) {
  return {
    AccountReference: orderId.slice(0, 12),
    Amount: Math.round(amount),
    BusinessShortCode: config.passwordShortcode,
    CallBackURL: config.callbackUrl,
    PartyA: formattedPhone,
    PartyB: config.businessShortCode,
    Password: password,
    PhoneNumber: formattedPhone,
    Timestamp: timestamp,
    TransactionDesc: `Order${orderId.slice(0, 8)}`,
    TransactionType: config.transactionType,
  };
}

async function getAccessToken(
  config: MpesaConfigSuccess,
  requestId: string,
): Promise<string> {
  const auth = Buffer.from(
    `${config.consumerKey}:${config.consumerSecret}`,
  ).toString("base64");

  const response = await fetch(
    `${config.apiBase}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );

  const raw = await response.text();
  if (!response.ok) {
    console.error(
      `[STK:${requestId}] M-Pesa OAuth failed (HTTP ${response.status}) at ${config.apiBase}/oauth/v1/generate:`,
      raw,
    );
    throw new Error(
      `Failed to get M-Pesa access token (HTTP ${response.status}): ${raw.slice(0, 200)}`,
    );
  }

  let data: { access_token?: string };
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Invalid JSON from M-Pesa token endpoint");
  }

  if (!data.access_token) {
    throw new Error("No access_token in M-Pesa response");
  }

  console.log(`[STK:${requestId}] OAuth token obtained`);
  return data.access_token;
}

function getProcessingStatusForPaidOrder(
  status: string | null | undefined,
): OrderStatus {
  if (status === "cancelled") {
    return "cancelled";
  }

  if (status === "completed") {
    return "completed";
  }

  return "processing";
}

function isPaymentStatusConstraintViolation(error: unknown): boolean {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code || "")
      : "";
  const details =
    typeof error === "object" && error !== null && "details" in error
      ? String((error as { details?: string }).details || "")
      : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message?: string }).message || "")
        : "";

  return (
    code === "23514" &&
    `${message} ${details}`.toLowerCase().includes("payment_status")
  );
}

export async function updateOrderPaymentState({
  legacyFallback,
  orderId,
  update,
}: {
  legacyFallback?: OrderPaymentStateUpdate;
  orderId: string;
  update: OrderPaymentStateUpdate;
}) {
  let { error } = await supabaseAdmin
    .from("orders")
    .update(update)
    .eq("id", orderId);

  if (!error) {
    return { usedLegacyFallback: false };
  }

  if (!legacyFallback || !isPaymentStatusConstraintViolation(error)) {
    return { error, usedLegacyFallback: false };
  }

  ({ error } = await supabaseAdmin
    .from("orders")
    .update(legacyFallback)
    .eq("id", orderId));

  if (error) {
    return { error, usedLegacyFallback: true };
  }

  return { usedLegacyFallback: true };
}

export function getLegacyInitiatedOrderUpdate(update: OrderPaymentStateUpdate) {
  return {
    ...update,
    payment_status: "processing",
    status: "processing" satisfies OrderStatus,
  };
}

export function getLegacyPaidOrderUpdate(status: string | null | undefined) {
  return {
    ...getPaidOrderUpdate(status),
    payment_status: "completed",
    status: status === "cancelled" ? "cancelled" : "completed",
  };
}

export function getLegacyFailureOrderUpdate({
  paymentFailureReason,
  paymentStatus,
  status,
}: {
  paymentFailureReason: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
}) {
  return {
    payment_failed_at: new Date().toISOString(),
    payment_failure_reason: paymentFailureReason,
    payment_status: "failed",
    status,
  };
}

export async function startStkPushForOrder({
  amount,
  orderId,
  phone,
  req,
  requestId,
}: {
  amount: number;
  orderId: string;
  phone: string;
  req: VercelRequest;
  requestId: string;
}): Promise<StartStkResult> {
  await requireOrdersPaymentSchema();

  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .select(
      "id, total, status, payment_status, mpesa_code, payment_initiated_at, mpesa_checkout_request_id",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (orderError) {
    console.error(
      `[STK:${requestId}] Failed to load order:`,
      orderError.message,
    );
    return {
      error: "Failed to load order",
      status: 500,
      success: false,
    };
  }

  if (!order) {
    return {
      error: "Order not found",
      status: 404,
      success: false,
    };
  }

  const orderAmount = toNumericAmount(order.total);
  if (Math.abs(orderAmount - amount) > 0.01) {
    return {
      error: "Amount does not match the order total",
      status: 400,
      success: false,
    };
  }

  const normalizedPaymentStatus = normalizePaymentStatus(order);
  const normalizedOrderStatus = normalizeOrderStatus(order);

  if (normalizedOrderStatus === "completed") {
    return {
      error: "Completed orders cannot receive a new payment request.",
      status: 409,
      success: false,
    };
  }

  if (normalizedOrderStatus === "cancelled") {
    return {
      error: "Cancelled orders cannot receive a new payment request.",
      status: 409,
      success: false,
    };
  }

  if (normalizedPaymentStatus === "paid") {
    return {
      alreadyPaid: true,
      checkoutRequestId: order.mpesa_checkout_request_id || null,
      message: "This order has already been paid.",
      orderId,
      paymentStatus: "paid",
      success: true,
    };
  }

  if (
    normalizedPaymentStatus === "initiated" &&
    order.payment_initiated_at &&
    Date.now() - new Date(order.payment_initiated_at).getTime() <
      ACTIVE_STK_WINDOW_MS
  ) {
    return {
      checkoutRequestId: order.mpesa_checkout_request_id || null,
      duplicate: true,
      message:
        "A payment prompt has already been sent. Check your phone to continue.",
      orderId,
      paymentStatus: "initiated",
      success: true,
    };
  }

  const config = buildMpesaConfig(req, requestId);
  if ("ok" in config && !config.ok) {
    return {
      error: config.error,
      status: config.status,
      success: false,
    };
  }

  try {
    const accessToken = await getAccessToken(config, requestId);
    const formattedPhone = normalizeMpesaPhone(phone);
    const timestamp = buildTimestamp();
    const password = Buffer.from(
      `${config.passwordShortcode}${config.passkey}${timestamp}`,
    ).toString("base64");

    const payload = buildStkPushPayload({
      amount: orderAmount,
      config,
      formattedPhone,
      orderId,
      password,
      timestamp,
    });

    console.log(
      `[STK:${requestId}] Sending STK request to ${config.apiBase}/mpesa/stkpush/v1/processrequest`,
      {
        accountReference: payload.AccountReference,
        amount: payload.Amount,
        businessShortCode: payload.BusinessShortCode,
        callbackUrl: payload.CallBackURL,
        transactionType: payload.TransactionType,
      },
    );

    const response = await fetch(
      `${config.apiBase}/mpesa/stkpush/v1/processrequest`,
      {
        body: JSON.stringify(payload),
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      },
    );

    const raw = await response.text();
    let data: Record<string, unknown>;

    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("Invalid JSON from Safaricom STK endpoint");
    }

    if (data.ResponseCode === "0") {
      const now = new Date().toISOString();
      const initiatedUpdate = {
        mpesa_checkout_request_id: String(data.CheckoutRequestID),
        mpesa_merchant_request_id: String(data.MerchantRequestID),
        payment_failed_at: null,
        payment_failure_reason: null,
        payment_initiated_at: now,
        payment_status: "initiated",
        status: normalizedOrderStatus,
      } satisfies OrderPaymentStateUpdate;
      const { error: updateError, usedLegacyFallback } =
        await updateOrderPaymentState({
          legacyFallback: getLegacyInitiatedOrderUpdate(initiatedUpdate),
          orderId,
          update: initiatedUpdate,
        });

      if (updateError) {
        console.error(
          `[STK:${requestId}] Failed to persist STK metadata:`,
          updateError.message,
        );
        return {
          error:
            "Payment request was sent but order state could not be updated",
          status: 500,
          success: false,
        };
      }

      if (usedLegacyFallback) {
        console.warn(
          `[STK:${requestId}] Applied legacy payment_status fallback for order ${orderId.slice(
            0,
            8,
          )}.`,
        );
      }

      return {
        checkoutRequestId: String(data.CheckoutRequestID),
        message:
          String(data.CustomerMessage || "").trim() ||
          "Please check your phone to complete the M-Pesa payment.",
        orderId,
        paymentStatus: "initiated",
        success: true,
      };
    }

    const failureMessage =
      String(
        data.errorMessage ||
          data.ResultDesc ||
          data.ResponseDescription ||
          "STK Push failed",
      ).trim() || "STK Push failed";

    await supabaseAdmin
      .from("orders")
      .update({
        mpesa_checkout_request_id: null,
        mpesa_merchant_request_id: null,
        payment_failed_at: new Date().toISOString(),
        payment_failure_reason: failureMessage,
        payment_status: "failed",
      })
      .eq("id", orderId);

    return {
      error: failureMessage,
      responseCode: String(data.ResponseCode || ""),
      status: 400,
      success: false,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`[STK:${requestId}] Unhandled STK error:`, message);

    await supabaseAdmin
      .from("orders")
      .update({
        payment_failed_at: new Date().toISOString(),
        payment_failure_reason: message,
        payment_status: "failed",
      })
      .eq("id", orderId);

    return {
      error: message,
      status: 500,
      success: false,
    };
  }
}

export function getPaidOrderUpdate(status: string | null | undefined) {
  return {
    payment_confirmed_at: new Date().toISOString(),
    payment_failed_at: null,
    payment_failure_reason: null,
    payment_status: "paid" as PaymentStatus,
    status: getProcessingStatusForPaidOrder(status),
  };
}
