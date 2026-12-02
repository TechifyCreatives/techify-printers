import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getOptionalUser } from "../../server/utils/auth.js";
import {
  type CheckoutQuote,
  type ResolvedCartLine,
  buildCheckoutQuote,
} from "../../server/utils/checkout.js";
import { startStkPushForOrder } from "../../server/utils/mpesa.js";
import {
  OrdersPaymentSchemaError,
  requireOrdersPaymentSchema,
} from "../../server/utils/orders-schema.js";
import { supabaseAdmin } from "../../server/utils/supabase.js";

type ExistingOrderItem = {
  price: number;
  product_id: string;
  product_name: string;
  quantity: number;
};

type ExistingOrderItemRow = ExistingOrderItem & {
  order_id: string;
};

type ExistingOrderRow = {
  created_at: string | null;
  id: string;
  phone: string | null;
  total: number;
};

const PHONE_REGEX = /^(0[17]\d{8}|254[17]\d{8}|\+254[17]\d{8})$/;

function buildResolvedCartFingerprint(lines: ResolvedCartLine[]) {
  return lines
    .map(
      (line) =>
        `${line.productId}:${line.productName}:${line.unitPrice}:${line.quantity}`,
    )
    .sort()
    .join("|");
}

function buildExistingOrderFingerprint(lines: ExistingOrderItem[]) {
  return lines
    .map(
      (line) =>
        `${line.product_id}:${line.product_name}:${Number(line.price || 0)}:${Number(line.quantity || 0)}`,
    )
    .sort()
    .join("|");
}

function buildOrderItemsPayload(orderId: string, lines: ResolvedCartLine[]) {
  return lines.map((line) => ({
    order_id: orderId,
    price: line.unitPrice,
    product_id: line.productId,
    product_name: line.productName,
    quantity: line.quantity,
  }));
}

function isSupabaseUniqueViolation(error: unknown, columnName?: string) {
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

  if (code !== "23505") {
    return false;
  }

  if (!columnName) {
    return true;
  }

  return `${message} ${details}`.includes(columnName);
}

function describeError(error: unknown) {
  if (error instanceof Error) {
    const extras =
      typeof error === "object" && error !== null
        ? {
            code:
              "code" in error ? String((error as { code?: string }).code || "") : "",
            details:
              "details" in error
                ? String((error as { details?: string }).details || "")
                : "",
            hint:
              "hint" in error ? String((error as { hint?: string }).hint || "") : "",
          }
        : { code: "", details: "", hint: "" };

    return JSON.stringify({
      code: extras.code || undefined,
      details: extras.details || undefined,
      hint: extras.hint || undefined,
      message: error.message,
      name: error.name,
    });
  }

  return String(error);
}

function isMissingColumnError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message?: string }).message || "")
        : "";

  const msg = message.toLowerCase();
  return (
    msg.includes("could not find the") ||
    (msg.includes("column") && msg.includes("schema cache")) ||
    msg.includes("does not exist")
  );
}

async function syncOrderPricingDetails(
  orderId: string,
  nextPhone: string,
  quote: CheckoutQuote,
) {
  let { error } = await supabaseAdmin
    .from("orders")
    .update({
      coupon_code: quote.appliedCoupon?.code ?? null,
      delivery_distance_km: quote.deliveryDistanceKm,
      delivery_fee: quote.deliveryFee,
      delivery_zone: quote.deliveryZone,
      discount_amount: quote.discountAmount,
      phone: nextPhone,
      subtotal: quote.subtotal,
      total: quote.total,
    })
    .eq("id", orderId);

  if (error && isMissingColumnError(error)) {
    console.warn(
      "[CHECKOUT] PostgREST missing optional pricing columns on orders table, updating core fields only",
    );
    ({ error } = await supabaseAdmin
      .from("orders")
      .update({
        phone: nextPhone,
        total: quote.total,
      })
      .eq("id", orderId));
  }

  if (error) {
    throw error;
  }
}

async function findReusableCheckoutOrder({
  cartFingerprint,
  checkoutSessionId,
  resolvedCartLines,
  total,
  userId,
}: {
  cartFingerprint: string;
  checkoutSessionId: string;
  resolvedCartLines: ResolvedCartLine[];
  total: number;
  userId: string | null;
}) {
  let query = supabaseAdmin
    .from("orders")
    .select("created_at, id, phone, total")
    .eq("checkout_session_id", checkoutSessionId);

  if (userId) {
    query = query.eq("user_id", userId);
  } else {
    query = query.is("user_id", null);
  }

  const { data: existingOrders, error: existingOrdersError } = await query.order(
    "created_at",
    { ascending: false },
  );

  if (existingOrdersError) {
    throw existingOrdersError;
  }

  const orders = (existingOrders || []) as ExistingOrderRow[];
  if (orders.length === 0) {
    return { order: null as ExistingOrderRow | null };
  }

  const { data: orderItems, error: orderItemsError } = await supabaseAdmin
    .from("order_items")
    .select("order_id, product_id, quantity, product_name, price")
    .in(
      "order_id",
      orders.map((order) => order.id),
    );

  if (orderItemsError) {
    throw orderItemsError;
  }

  const itemsByOrderId = ((orderItems || []) as ExistingOrderItemRow[]).reduce<
    Record<string, ExistingOrderItem[]>
  >((grouped, item) => {
    grouped[item.order_id] = grouped[item.order_id] || [];
    grouped[item.order_id].push(item);
    return grouped;
  }, {});

  for (const order of orders) {
    if (Math.abs(Number(order.total || 0) - total) > 0.01) {
      continue;
    }

    const existingItems = itemsByOrderId[order.id] || [];
    if (existingItems.length === 0) {
      const { error: hydrateItemsError } = await supabaseAdmin
        .from("order_items")
        .insert(buildOrderItemsPayload(order.id, resolvedCartLines));

      if (hydrateItemsError) {
        throw hydrateItemsError;
      }

      return { order };
    }

    if (buildExistingOrderFingerprint(existingItems) === cartFingerprint) {
      return { order };
    }
  }

  return {
    conflict:
      "This checkout session no longer matches the current cart. Refresh and try again.",
    order: null as ExistingOrderRow | null,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const user = await getOptionalUser(req);
  const userId = user?.id ?? null;

  const requestId = Date.now().toString(36);

  try {
    const {
      cartItems,
      checkoutSessionId,
      couponCode,
      deliveryDistanceKm,
      deliveryDetails,
      deliveryZone,
      phone,
    } = req.body || {};

    const details = (deliveryDetails && typeof deliveryDetails === "object" ? deliveryDetails : {}) as Record<string, unknown>;
    const clean = (value: unknown, max = 200) =>
      typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
    const customerName = [clean(details.firstName, 100), clean(details.lastName, 100)].filter(Boolean).join(" ") || null;

    if (
      !checkoutSessionId ||
      typeof checkoutSessionId !== "string" ||
      checkoutSessionId.length < 8
    ) {
      return res.status(400).json({ error: "Missing checkout session id" });
    }

    if (!phone || typeof phone !== "string" || !PHONE_REGEX.test(phone.trim())) {
      return res.status(400).json({
        error:
          "Please enter a valid Kenyan phone number (e.g., 0712345678 or 254712345678)",
      });
    }

    const quoteResult = await buildCheckoutQuote({
      cartItems,
      couponCode,
      deliveryDistanceKm,
      deliveryZone,
    });

    if (quoteResult.error || !quoteResult.quote) {
      return res.status(400).json({
        error: quoteResult.error || "Unable to validate your cart",
      });
    }

    if (couponCode && quoteResult.quote.couponError) {
      return res.status(400).json({
        error: quoteResult.quote.couponError,
      });
    }

    const quote = quoteResult.quote;
    const normalizedPhone = phone.trim();
    const cartFingerprint = buildResolvedCartFingerprint(quote.resolvedCartLines);

    await requireOrdersPaymentSchema();

    const reusableOrderResult = await findReusableCheckoutOrder({
      cartFingerprint,
      checkoutSessionId,
      resolvedCartLines: quote.resolvedCartLines,
      total: quote.total,
      userId,
    });

    if (reusableOrderResult.conflict) {
      return res.status(409).json({
        error: reusableOrderResult.conflict,
      });
    }

    let orderId = reusableOrderResult.order?.id as string | undefined;

    if (reusableOrderResult.order) {
      await syncOrderPricingDetails(
        reusableOrderResult.order.id,
        normalizedPhone,
        quote,
      );
    } else {
      let { data: createdOrder, error: createOrderError } = await supabaseAdmin
        .from("orders")
        .insert({
          checkout_session_id: checkoutSessionId,
          coupon_code: quote.appliedCoupon?.code ?? null,
          delivery_distance_km: quote.deliveryDistanceKm,
          delivery_fee: quote.deliveryFee,
          delivery_zone: quote.deliveryZone,
          discount_amount: quote.discountAmount,
          payment_status: "pending",
          phone: normalizedPhone,
          customer_name: customerName,
          customer_email: clean(details.email, 200),
          delivery_county: clean(details.city, 60),
          delivery_address: clean(details.address, 300),
          status: "pending",
          subtotal: quote.subtotal,
          total: quote.total,
          user_id: userId,
        })
        .select("id")
        .single();

      if (createOrderError && isMissingColumnError(createOrderError)) {
        console.warn(
          "[CHECKOUT] PostgREST missing optional columns on orders table, inserting core payload",
        );
        const coreRes = await supabaseAdmin
          .from("orders")
          .insert({
            checkout_session_id: checkoutSessionId,
            payment_status: "pending",
            phone: normalizedPhone,
            status: "pending",
            total: quote.total,
            user_id: userId,
          })
          .select("id")
          .single();

        createdOrder = coreRes.data;
        createOrderError = coreRes.error;
      }

      if (createOrderError) {
        if (isSupabaseUniqueViolation(createOrderError, "checkout_session_id")) {
          const racedOrderResult = await findReusableCheckoutOrder({
            cartFingerprint,
            checkoutSessionId,
            resolvedCartLines: quote.resolvedCartLines,
            total: quote.total,
            userId,
          });

          if (racedOrderResult.conflict) {
            return res.status(409).json({
              error: racedOrderResult.conflict,
            });
          }

          if (!racedOrderResult.order) {
            throw createOrderError;
          }

          orderId = racedOrderResult.order.id;
          await syncOrderPricingDetails(
            racedOrderResult.order.id,
            normalizedPhone,
            quote,
          );
        } else {
          throw createOrderError;
        }
      } else if (!createdOrder) {
        throw new Error("Failed to create order");
      }

      if (!orderId && createdOrder) {
        orderId = createdOrder.id;

        const { error: itemsError } = await supabaseAdmin
          .from("order_items")
          .insert(buildOrderItemsPayload(orderId, quote.resolvedCartLines));

        if (itemsError) {
          await supabaseAdmin.from("orders").delete().eq("id", orderId);
          throw itemsError;
        }
      }

      if (!orderId) {
        throw createOrderError || new Error("Failed to create order");
      }
    }

    const stkResult = await startStkPushForOrder({
      amount: quote.total,
      orderId: orderId!,
      phone: normalizedPhone,
      req,
      requestId,
    });

    if (!stkResult.success) {
      return res.status(stkResult.status).json({
        error: stkResult.error,
        orderId,
        responseCode: stkResult.responseCode,
      });
    }

    return res.status(200).json({
      alreadyPaid: !!stkResult.alreadyPaid,
      appliedCoupon: quote.appliedCoupon,
      checkoutRequestId: stkResult.checkoutRequestId,
      deliveryFee: quote.deliveryFee,
      discountAmount: quote.discountAmount,
      duplicate: !!stkResult.duplicate,
      message: stkResult.message,
      orderId: stkResult.orderId,
      paymentStatus: stkResult.paymentStatus,
      subtotal: quote.subtotal,
      success: true,
      total: quote.total,
    });
  } catch (error) {
    if (error instanceof OrdersPaymentSchemaError) {
      return res.status(503).json({
        error: error.message,
        missingColumns: error.missingColumns,
      });
    }

    console.error(`[CHECKOUT:${requestId}]`, describeError(error));
    return res.status(500).json({ error: "Failed to process checkout" });
  }
}
