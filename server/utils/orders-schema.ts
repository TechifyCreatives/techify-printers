import { supabaseAdmin } from "./supabase.js";

const REQUIRED_ORDER_PAYMENT_COLUMNS = [
  "checkout_session_id",
  "mpesa_checkout_request_id",
  "mpesa_merchant_request_id",
  "payment_confirmed_at",
  "payment_failed_at",
  "payment_failure_reason",
  "payment_initiated_at",
  "payment_status",
] as const;

const ORDERS_PAYMENT_SCHEMA_MIGRATIONS = [
  "supabase/migrations/20260426062016_e582c57b-0b64-4c24-836c-42ab68f6d54a.sql",
  "supabase/migrations/20260427093000_add_order_payment_state.sql",
  "supabase/migrations/20260502113000_expand_orders_payment_status_constraint.sql",
] as const;

type RequiredOrderPaymentColumn = (typeof REQUIRED_ORDER_PAYMENT_COLUMNS)[number];

export type OrdersSchemaSupport = {
  hasPaymentColumns: boolean;
  missingColumns: RequiredOrderPaymentColumn[];
};

export class OrdersPaymentSchemaError extends Error {
  missingColumns: RequiredOrderPaymentColumn[];

  constructor(missingColumns: RequiredOrderPaymentColumn[]) {
    super(
      `Supabase orders payment schema is outdated. Missing columns: ${missingColumns.join(
        ", ",
      )}. Run these migrations on the connected project: ${ORDERS_PAYMENT_SCHEMA_MIGRATIONS.join(
        ", ",
      )}.`,
    );
    this.name = "OrdersPaymentSchemaError";
    this.missingColumns = missingColumns;
  }
}

let cachedOrdersSchemaSupport: Promise<OrdersSchemaSupport> | null = null;

async function hasOrderColumn(column: RequiredOrderPaymentColumn): Promise<boolean> {
  const { error } = await supabaseAdmin.from("orders").select(`id, ${column}`).limit(1);

  if (!error) {
    return true;
  }

  if (error.message.includes(`column orders.${column} does not exist`)) {
    return false;
  }

  throw error;
}

export async function getOrdersSchemaSupport(): Promise<OrdersSchemaSupport> {
  if (!cachedOrdersSchemaSupport) {
    cachedOrdersSchemaSupport = Promise.all(
      REQUIRED_ORDER_PAYMENT_COLUMNS.map(async (column) => ({
        column,
        exists: await hasOrderColumn(column),
      })),
    )
      .then((results) => {
        const missingColumns = results
          .filter((result) => !result.exists)
          .map((result) => result.column);

        return {
          hasPaymentColumns: missingColumns.length === 0,
          missingColumns,
        };
      })
      .catch((error) => {
        cachedOrdersSchemaSupport = null;
        throw error;
      });
  }

  return cachedOrdersSchemaSupport;
}

export async function requireOrdersPaymentSchema() {
  const schemaSupport = await getOrdersSchemaSupport();
  if (!schemaSupport.hasPaymentColumns) {
    throw new OrdersPaymentSchemaError(schemaSupport.missingColumns);
  }

  return schemaSupport;
}
