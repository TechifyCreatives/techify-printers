import type { VercelRequest, VercelResponse } from "@vercel/node";
import { supabaseAdmin } from "../../server/utils/supabase.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CartItem {
  id: string;
  quantity: number;
}

interface OrderItemInput {
  orderId: string;
  cartItems: CartItem[];
}

interface Product {
  id: string;
  name: string;
  price: number;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  details?: string[];
}

// ---------------------------------------------------------------------------
// Input Validation
// ---------------------------------------------------------------------------

function validateInput(
  body: unknown,
): { valid: true; data: OrderItemInput } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body is required" };
  }

  const { orderId, cartItems } = body as Record<string, unknown>;

  // Validate orderId
  if (!orderId || typeof orderId !== "string") {
    return { valid: false, error: "Invalid order ID" };
  }

  // Validate cartItems
  if (!Array.isArray(cartItems)) {
    return { valid: false, error: "Cart items must be an array" };
  }

  if (cartItems.length === 0) {
    return { valid: false, error: "Cart is empty" };
  }

  // Validate each cart item
  const invalidItems: string[] = [];
  const validItems: CartItem[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < cartItems.length; i++) {
    const item = cartItems[i] as Record<string, unknown>;
    const id = item.id;
    const quantity = item.quantity;

    // Check for valid id
    if (!id || typeof id !== "string") {
      invalidItems.push(`Item at index ${i}: missing or invalid id`);
      continue;
    }

    // Check for valid quantity
    if (
      typeof quantity !== "number" ||
      quantity <= 0 ||
      !Number.isInteger(quantity)
    ) {
      invalidItems.push(
        `Item at index ${i}: invalid quantity (must be positive integer)`,
      );
      continue;
    }

    // Check for duplicates
    if (seenIds.has(id)) {
      invalidItems.push(`Item at index ${i}: duplicate product id "${id}"`);
      continue;
    }
    seenIds.add(id);

    validItems.push({ id, quantity });
  }

  if (invalidItems.length > 0) {
    return {
      valid: false,
      error: `Invalid cart items: ${invalidItems.join("; ")}`,
    };
  }

  return { valid: true, data: { orderId, cartItems: validItems } };
}

// ---------------------------------------------------------------------------
// Main Handler
// ---------------------------------------------------------------------------

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method Not Allowed",
    } as ApiResponse);
  }

  const requestId = Date.now().toString(36);
  console.log(
    `[ORDER-ITEMS:${requestId}] ===== CREATE ORDER ITEMS REQUEST START =====`,
  );

  try {
    // ── Input validation ────────────────────────────────────────────────────
    const validation = validateInput(req.body);
    if (!validation.valid) {
      console.log(
        `[ORDER-ITEMS:${requestId}] Validation failed: ${validation.error}`,
      );
      return res.status(400).json({
        success: false,
        error: validation.error,
      } as ApiResponse);
    }

    const { orderId, cartItems } = validation.data;
    console.log(
      `[ORDER-ITEMS:${requestId}] Order ID: ${orderId.slice(0, 8)}..., Items: ${cartItems.length}`,
    );

    // ── Extract product IDs ─────────────────────────────────────────────────
    const productIds = cartItems.map((item) => item.id);
    console.log(
      `[ORDER-ITEMS:${requestId}] Fetching products: ${productIds.length} items`,
    );

    // ── Fetch products from database ────────────────────────────────────────
    const { data: products, error: fetchError } = await supabaseAdmin
      .from("products")
      .select("id, name, price")
      .in("id", productIds);

    if (fetchError) {
      console.error(
        `[ORDER-ITEMS:${requestId}] Database fetch error:`,
        fetchError,
      );
      return res.status(500).json({
        success: false,
        error: "Failed to fetch product details",
        details: [fetchError.message],
      } as ApiResponse);
    }

    // ── Validate all products exist ─────────────────────────────────────────
    const fetchedProductMap = new Map<string, Product>();
    products?.forEach((product) => {
      fetchedProductMap.set(product.id, product);
    });

    const missingProducts: string[] = [];
    const foundProducts: string[] = [];

    for (const item of cartItems) {
      if (fetchedProductMap.has(item.id)) {
        foundProducts.push(item.id);
      } else {
        missingProducts.push(item.id);
      }
    }

    if (missingProducts.length > 0) {
      console.log(
        `[ORDER-ITEMS:${requestId}] Missing products: ${missingProducts.join(", ")}`,
      );
      return res.status(400).json({
        success: false,
        error: "One or more products in your cart are no longer available",
        details: [`Missing product IDs: ${missingProducts.join(", ")}`],
      } as ApiResponse);
    }

    console.log(
      `[ORDER-ITEMS:${requestId}] All ${foundProducts.length} products validated successfully`,
    );

    // ── Build order_items payload using database values ─────────────────────
    const orderItemsPayload = cartItems.map((item) => {
      const product = fetchedProductMap.get(item.id)!;
      return {
        order_id: orderId,
        product_id: product.id,
        product_name: product.name,
        price: product.price,
        quantity: item.quantity,
      };
    });

    console.log(
      `[ORDER-ITEMS:${requestId}] Inserting ${orderItemsPayload.length} order items`,
    );

    // ── Insert order items ──────────────────────────────────────────────────
    const { error: insertError } = await supabaseAdmin
      .from("order_items")
      .insert(orderItemsPayload);

    if (insertError) {
      console.error(`[ORDER-ITEMS:${requestId}] Insert error:`, insertError);
      return res.status(500).json({
        success: false,
        error: "Failed to save order items",
        details: [insertError.message],
      } as ApiResponse);
    }

    console.log(
      `[ORDER-ITEMS:${requestId}] ===== ORDER ITEMS CREATED SUCCESSFULLY =====`,
    );

    return res.status(201).json({
      success: true,
      data: {
        orderId,
        itemsCreated: orderItemsPayload.length,
      },
    } as ApiResponse);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error(`[ORDER-ITEMS:${requestId}] Unexpected error:`, error);

    return res.status(500).json({
      success: false,
      error: "An unexpected error occurred",
      details: [errorMessage],
    } as ApiResponse);
  }
}
