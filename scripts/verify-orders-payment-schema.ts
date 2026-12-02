import dotenv from "dotenv";
import { requireOrdersPaymentSchema } from "../server/utils/orders-schema.js";

dotenv.config();

async function main() {
  try {
    const support = await requireOrdersPaymentSchema();
    console.log("Orders payment schema is ready.");
    console.log(JSON.stringify(support, null, 2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Orders payment schema verification failed.");
    console.error(message);
    process.exitCode = 1;
  }
}

void main();
