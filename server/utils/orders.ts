export const ORDER_STATUSES = [
  "pending",
  "processing",
  "completed",
  "cancelled",
] as const;

export const PAYMENT_STATUSES = [
  "pending",
  "initiated",
  "paid",
  "failed",
  "cancelled",
  "timeout",
] as const;

const LEGACY_PAYMENT_STATUS_MAP = {
  completed: "paid",
  processing: "initiated",
} as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

type OrderLike = {
  created_at?: string | null;
  mpesa_code?: string | null;
  payment_status?: string | null;
  status?: string | null;
  total?: number | string | null;
};

const ORDER_STATUS_SET = new Set<string>(ORDER_STATUSES);
const PAYMENT_STATUS_SET = new Set<string>(PAYMENT_STATUSES);

export function toNumericAmount(value: number | string | null | undefined): number {
  const numeric = Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function normalizePaymentStatus(order: OrderLike): PaymentStatus {
  if (order.payment_status && PAYMENT_STATUS_SET.has(order.payment_status)) {
    return order.payment_status as PaymentStatus;
  }

  if (
    order.payment_status &&
    order.payment_status in LEGACY_PAYMENT_STATUS_MAP
  ) {
    return LEGACY_PAYMENT_STATUS_MAP[
      order.payment_status as keyof typeof LEGACY_PAYMENT_STATUS_MAP
    ];
  }

  if (order.mpesa_code) {
    return "paid";
  }

  switch (order.status) {
    case "completed":
    case "paid":
      return "paid";
    case "failed":
      return "failed";
    case "cancelled":
      return "cancelled";
    case "processing":
      return "initiated";
    default:
      return "pending";
  }
}

export function normalizeOrderStatus(order: OrderLike): OrderStatus {
  if (order.status && ORDER_STATUS_SET.has(order.status)) {
    return order.status as OrderStatus;
  }

  if (order.status === "paid") {
    return "processing";
  }

  if (order.status === "failed") {
    return "pending";
  }

  return normalizePaymentStatus(order) === "paid" ? "processing" : "pending";
}

export function isRevenueEligible(order: OrderLike): boolean {
  return (
    normalizePaymentStatus(order) === "paid" &&
    normalizeOrderStatus(order) !== "cancelled"
  );
}

export function calculateRevenue(orders: OrderLike[]): number {
  return orders.reduce((sum, order) => {
    if (!isRevenueEligible(order)) {
      return sum;
    }

    return sum + toNumericAmount(order.total);
  }, 0);
}

export function calculateGrowthMetrics(orders: OrderLike[]) {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const last30DaysStart = now - 30 * dayMs;
  const previous30DaysStart = now - 60 * dayMs;

  const validOrders = orders.filter(
    (order) => !!order.created_at && isRevenueEligible(order),
  );

  const last30DaysOrders = validOrders.filter((order) => {
    const createdAt = new Date(order.created_at as string).getTime();
    return createdAt >= last30DaysStart;
  });

  const previous30DaysOrders = validOrders.filter((order) => {
    const createdAt = new Date(order.created_at as string).getTime();
    return createdAt >= previous30DaysStart && createdAt < last30DaysStart;
  });

  const recentRevenue = calculateRevenue(last30DaysOrders);
  const previousRevenue = calculateRevenue(previous30DaysOrders);

  const revenueChange =
    previousRevenue > 0
      ? ((recentRevenue - previousRevenue) / previousRevenue) * 100
      : recentRevenue > 0
        ? 100
        : 0;

  const recentOrders = last30DaysOrders.length;
  const previousOrders = previous30DaysOrders.length;
  const ordersChange =
    previousOrders > 0
      ? ((recentOrders - previousOrders) / previousOrders) * 100
      : recentOrders > 0
        ? 100
        : 0;

  return {
    ordersChange: Math.round(ordersChange * 10) / 10,
    revenueChange: Math.round(revenueChange * 10) / 10,
  };
}

export function buildOrderStats(orders: OrderLike[]) {
  return {
    completedOrders: orders.filter(
      (order) => normalizeOrderStatus(order) === "completed",
    ).length,
    pendingOrders: orders.filter(
      (order) => normalizeOrderStatus(order) === "pending",
    ).length,
    totalOrders: orders.length,
    totalRevenue: calculateRevenue(orders),
  };
}
