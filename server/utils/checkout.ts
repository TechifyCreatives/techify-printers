import {
  type AppliedCouponSummary,
  type CouponDiscountType,
  type DeliveryZone,
  calculateCouponDiscountAmount,
  calculateDeliveryFee,
  getDeliveryDistanceValidationMessage,
  normalizeCouponCode,
  normalizeDeliveryZone,
} from "../../src/lib/checkoutPricing.js";
import { supabaseAdmin } from "./supabase.js";

type VariantAttributes = Record<string, string>;

export type CartItemInput = {
  id: string;
  quantity: number;
  sku?: string;
  // Configured per-product price for made-to-order print items (priced in the
  // order panel). When present and valid it is trusted as the unit price.
  price?: number;
  variantAttributes?: VariantAttributes;
};

type ProductRow = {
  discount_price: number | null;
  id: string;
  name: string;
  price: number;
  stock: number | null;
};

type ProductVariantRow = {
  price_adjustment: number | null;
  product_id: string;
  sku: string | null;
  stock: number | null;
  variant_type: string;
  variant_value: string;
};

type CouponRow = {
  code: string;
  description: string | null;
  discount_type: CouponDiscountType;
  discount_value: number;
  expires_at: string | null;
  is_active: boolean;
  minimum_order_total: number | null;
  starts_at: string | null;
};

export type ResolvedCartLine = {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
};

export type CheckoutQuote = {
  appliedCoupon: AppliedCouponSummary | null;
  couponError: string | null;
  deliveryDistanceKm: number | null;
  deliveryFee: number;
  deliveryZone: DeliveryZone;
  discountAmount: number;
  resolvedCartLines: ResolvedCartLine[];
  subtotal: number;
  total: number;
};

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

function normalizeVariantAttributes(
  variantAttributes?: VariantAttributes,
): VariantAttributes {
  return Object.entries(variantAttributes || {})
    .filter(([, value]) => Boolean(value))
    .sort(([left], [right]) => left.localeCompare(right))
    .reduce<VariantAttributes>((result, [key, value]) => {
      result[key] = value;
      return result;
    }, {});
}

function formatVariantSummary(variantAttributes?: VariantAttributes) {
  return Object.entries(normalizeVariantAttributes(variantAttributes))
    .map(([, value]) => value)
    .join(" / ");
}

function buildRequestLineKey(item: CartItemInput) {
  return [
    item.id,
    item.sku || "",
    Object.entries(normalizeVariantAttributes(item.variantAttributes))
      .map(([key, value]) => `${key}:${value}`)
      .join("|"),
  ].join("::");
}

export function validateCartItems(
  cartItems: unknown,
): { cartItems: CartItemInput[]; error?: string } {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return { cartItems: [], error: "Cart is empty" };
  }

  const seenLineKeys = new Set<string>();
  const sanitizedItems: CartItemInput[] = [];

  for (const [index, item] of cartItems.entries()) {
    if (!item || typeof item !== "object") {
      return { cartItems: [], error: `Invalid cart item at index ${index}` };
    }

    const { id, quantity, sku, price, variantAttributes } = item as Record<
      string,
      unknown
    >;

    if (!id || typeof id !== "string") {
      return { cartItems: [], error: `Invalid product id at index ${index}` };
    }

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return {
        cartItems: [],
        error: `Invalid quantity for product ${id}`,
      };
    }

    if (sku !== undefined && sku !== null && typeof sku !== "string") {
      return { cartItems: [], error: `Invalid SKU for product ${id}` };
    }

    if (
      variantAttributes !== undefined &&
      variantAttributes !== null &&
      (typeof variantAttributes !== "object" || Array.isArray(variantAttributes))
    ) {
      return {
        cartItems: [],
        error: `Invalid variant data for product ${id}`,
      };
    }

    const normalizedVariantAttributes = Object.entries(
      (variantAttributes as Record<string, unknown>) || {},
    ).reduce<VariantAttributes>((result, [key, value]) => {
      if (typeof value === "string" && value.trim()) {
        result[key] = value.trim();
      }
      return result;
    }, {});

    const sanitizedItem: CartItemInput = {
      id,
      quantity,
      sku: typeof sku === "string" && sku.trim() ? sku.trim() : undefined,
      price:
        typeof price === "number" && Number.isFinite(price) && price > 0
          ? price
          : undefined,
      variantAttributes:
        Object.keys(normalizedVariantAttributes).length > 0
          ? normalizedVariantAttributes
          : undefined,
    };

    const lineKey = buildRequestLineKey(sanitizedItem);
    if (seenLineKeys.has(lineKey)) {
      return { cartItems: [], error: `Duplicate product in cart: ${id}` };
    }

    seenLineKeys.add(lineKey);
    sanitizedItems.push(sanitizedItem);
  }

  return { cartItems: sanitizedItems };
}

function groupVariantsByProduct(variants: ProductVariantRow[]) {
  return variants.reduce<Record<string, ProductVariantRow[]>>((grouped, row) => {
    grouped[row.product_id] = grouped[row.product_id] || [];
    grouped[row.product_id].push(row);
    return grouped;
  }, {});
}

function resolveCartLine(
  item: CartItemInput,
  product: ProductRow,
  variantsByProduct: Record<string, ProductVariantRow[]>,
): { error?: string; line?: ResolvedCartLine } {
  const selectedVariantAttributes = normalizeVariantAttributes(
    item.variantAttributes,
  );
  const selectedVariantEntries = Object.entries(selectedVariantAttributes);
  const productVariants = variantsByProduct[product.id] || [];
  const basePrice = Number(product.discount_price ?? product.price ?? 0);
  // Null stock means the item is made-to-order (print jobs), not out of stock.
  const baseStock =
    product.stock == null
      ? Number.POSITIVE_INFINITY
      : Number(product.stock);

  // Made-to-order print items carry a configured price from the order panel.
  // Trust it and skip inventory-variant matching and stock gating, which do not
  // apply to custom print jobs (and whose variant table is intentionally empty).
  const configuredPrice =
    typeof item.price === "number" &&
    Number.isFinite(item.price) &&
    item.price > 0
      ? item.price
      : null;

  if (configuredPrice !== null) {
    const variantSummary = formatVariantSummary(selectedVariantAttributes);
    return {
      line: {
        productId: product.id,
        productName: variantSummary
          ? `${product.name} (${variantSummary})`
          : product.name,
        quantity: item.quantity,
        unitPrice: roundCurrency(configuredPrice),
      },
    };
  }

  let totalAdjustment = 0;
  let availableStock = baseStock;

  if (selectedVariantEntries.length > 0 && productVariants.length > 0) {
    const matchedVariantRows = selectedVariantEntries.map(([type, value]) => {
      const row = productVariants.find(
        (variant) =>
          variant.variant_type.toLowerCase() === type.toLowerCase() &&
          variant.variant_value.toLowerCase() === value.toLowerCase(),
      );

      return row;
    });

    if (matchedVariantRows.some((row) => !row)) {
      return {
        error: `A selected variant for "${product.name}" is no longer available`,
      };
    }

    totalAdjustment = matchedVariantRows.reduce(
      (sum, row) => sum + Number(row?.price_adjustment ?? 0),
      0,
    );

    availableStock =
      matchedVariantRows.reduce<number | null>((lowestStock, row) => {
        const variantStock = Number(row?.stock ?? baseStock);
        return lowestStock === null
          ? variantStock
          : Math.min(lowestStock, variantStock);
      }, null) ?? baseStock;
  }

  if (availableStock <= 0) {
    return {
      error: `"${product.name}" is currently out of stock`,
    };
  }

  if (item.quantity > availableStock) {
    return {
      error: `Only ${availableStock} unit(s) of "${product.name}" are available`,
    };
  }

  const variantSummary = formatVariantSummary(selectedVariantAttributes);

  return {
    line: {
      productId: product.id,
      productName: variantSummary
        ? `${product.name} (${variantSummary})`
        : product.name,
      quantity: item.quantity,
      unitPrice: roundCurrency(basePrice + totalAdjustment),
    },
  };
}

async function resolveCartLines(cartItems: CartItemInput[]) {
  const uniqueProductIds = Array.from(new Set(cartItems.map((item) => item.id)));

  const { data: products, error: productsError } = await supabaseAdmin
    .from("products")
    .select("id, name, price, discount_price, stock")
    .in("id", uniqueProductIds);

  if (productsError) {
    throw productsError;
  }

  const productMap = new Map(
    ((products || []) as ProductRow[]).map((product) => [product.id, product]),
  );

  if (productMap.size !== uniqueProductIds.length) {
    return {
      error: "One or more products in your cart are no longer available",
      resolvedCartLines: [] as ResolvedCartLine[],
    };
  }

  const variantProductIds = Array.from(
    new Set(cartItems.filter((item) => item.variantAttributes).map((item) => item.id)),
  );

  let variantsByProduct: Record<string, ProductVariantRow[]> = {};
  if (variantProductIds.length > 0) {
    const { data: variants, error: variantsError } = await supabaseAdmin
      .from("product_variants")
      .select("product_id, variant_type, variant_value, price_adjustment, stock, sku")
      .in("product_id", variantProductIds);

    if (variantsError) {
      throw variantsError;
    }

    variantsByProduct = groupVariantsByProduct(
      (variants || []) as ProductVariantRow[],
    );
  }

  const resolvedCartLines: ResolvedCartLine[] = [];

  for (const item of cartItems) {
    const product = productMap.get(item.id);
    if (!product) {
      return {
        error: "One or more products in your cart are no longer available",
        resolvedCartLines: [] as ResolvedCartLine[],
      };
    }

    const resolvedLine = resolveCartLine(item, product, variantsByProduct);
    if (resolvedLine.error || !resolvedLine.line) {
      return {
        error: resolvedLine.error || "Unable to validate your cart",
        resolvedCartLines: [] as ResolvedCartLine[],
      };
    }

    resolvedCartLines.push(resolvedLine.line);
  }

  return { resolvedCartLines };
}

async function loadCouponByCode(code: string) {
  const { data, error } = await supabaseAdmin
    .from("coupons")
    .select(
      "code, description, discount_type, discount_value, minimum_order_total, is_active, starts_at, expires_at",
    )
    .ilike("code", code)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as CouponRow | null;
}

async function resolveCoupon({
  couponCode,
  deliveryFee,
  subtotal,
}: {
  couponCode: string;
  deliveryFee: number;
  subtotal: number;
}) {
  const coupon = await loadCouponByCode(couponCode);

  if (!coupon) {
    return {
      appliedCoupon: null,
      couponError: "That coupon code was not found.",
      discountAmount: 0,
    };
  }

  if (!coupon.is_active) {
    return {
      appliedCoupon: null,
      couponError: "That coupon is not active right now.",
      discountAmount: 0,
    };
  }

  const now = Date.now();
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now) {
    return {
      appliedCoupon: null,
      couponError: "That coupon is not active yet.",
      discountAmount: 0,
    };
  }

  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < now) {
    return {
      appliedCoupon: null,
      couponError: "That coupon has expired.",
      discountAmount: 0,
    };
  }

  const minimumOrderTotal = Number(coupon.minimum_order_total ?? 0);
  if (subtotal < minimumOrderTotal) {
    return {
      appliedCoupon: null,
      couponError: `This coupon requires a minimum item subtotal of KSh ${minimumOrderTotal.toLocaleString()}.`,
      discountAmount: 0,
    };
  }

  const appliedCoupon: AppliedCouponSummary = {
    code: coupon.code,
    description: coupon.description,
    discountType: coupon.discount_type,
    discountValue: Number(coupon.discount_value ?? 0),
    minimumOrderTotal: minimumOrderTotal || null,
  };

  const discountAmount = calculateCouponDiscountAmount({
    coupon: appliedCoupon,
    deliveryFee,
    subtotal,
  });

  if (discountAmount <= 0) {
    return {
      appliedCoupon: null,
      couponError: "That coupon does not apply to this order.",
      discountAmount: 0,
    };
  }

  return {
    appliedCoupon,
    couponError: null,
    discountAmount,
  };
}

export async function buildCheckoutQuote({
  cartItems: rawCartItems,
  couponCode,
  deliveryDistanceKm,
  deliveryZone: rawDeliveryZone,
}: {
  cartItems: unknown;
  couponCode?: string | null;
  deliveryDistanceKm?: number | string | null;
  deliveryZone?: string | null;
}): Promise<{ error?: string; quote?: CheckoutQuote }> {
  const deliveryZone = normalizeDeliveryZone(rawDeliveryZone);
  if (!deliveryZone) {
    return { error: "Choose a valid delivery area before checkout." };
  }

  const deliveryDistanceError = getDeliveryDistanceValidationMessage(
    deliveryZone,
    deliveryDistanceKm,
  );
  if (deliveryDistanceError) {
    return { error: deliveryDistanceError };
  }

  const cartValidation = validateCartItems(rawCartItems);
  if (cartValidation.error) {
    return { error: cartValidation.error };
  }

  const cartResolution = await resolveCartLines(cartValidation.cartItems);
  if (cartResolution.error) {
    return { error: cartResolution.error };
  }

  const resolvedCartLines = cartResolution.resolvedCartLines;
  const subtotal = roundCurrency(
    resolvedCartLines.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    ),
  );

  const { deliveryFee, normalizedDistanceKm } = calculateDeliveryFee({
    deliveryZone,
    distanceKm: deliveryDistanceKm,
  });

  const normalizedCouponCode = normalizeCouponCode(couponCode);
  let appliedCoupon: AppliedCouponSummary | null = null;
  let couponError: string | null = null;
  let discountAmount = 0;

  if (normalizedCouponCode) {
    const couponResult = await resolveCoupon({
      couponCode: normalizedCouponCode,
      deliveryFee,
      subtotal,
    });

    appliedCoupon = couponResult.appliedCoupon;
    couponError = couponResult.couponError;
    discountAmount = couponResult.discountAmount;
  }

  const total = roundCurrency(subtotal + deliveryFee - discountAmount);

  return {
    quote: {
      appliedCoupon,
      couponError,
      deliveryDistanceKm: normalizedDistanceKm,
      deliveryFee,
      deliveryZone,
      discountAmount,
      resolvedCartLines,
      subtotal,
      total: Math.max(total, 0),
    },
  };
}
