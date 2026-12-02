import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { VercelRequest, VercelResponse } from "@vercel/node";
import adminDashboardHandler from "./api/admin/dashboard.js";
import adminOrdersHandler from "./api/admin/orders.js";
import callbackHandler from "./api/mpesa/callback.js";
import reconcileHandler from "./api/mpesa/reconcile.js";
import simulateHandler from "./api/mpesa/simulate.js";
import statusHandler from "./api/mpesa/status.js";
import stkPushHandler from "./api/mpesa/stkpush.js";
import checkoutHandler from "./api/orders/checkout.js";
import quoteHandler from "./api/orders/quote.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.text({ type: "application/json" }));

const runVercelHandler =
  (handler: unknown) => async (req: Request, res: Response) => {
    try {
      const vercelReq = req as unknown as VercelRequest;
      const vercelRes = {
        end: () => res.end(),
        json: (data: unknown) => res.json(data),
        send: (data: unknown) => res.send(data),
        setHeader: (name: string, value: string | string[]) => {
          res.setHeader(name, value);
          return vercelRes;
        },
        status: (code: number) => {
          res.status(code);
          return vercelRes;
        },
      } as unknown as VercelResponse;

      if (typeof vercelReq.body === "string") {
        try {
          vercelReq.body = JSON.parse(vercelReq.body);
        } catch {
          // Leave text payload untouched if it is not JSON.
        }
      }

      await (handler as (req: VercelRequest, res: VercelResponse) => Promise<void>)(
        vercelReq,
        vercelRes,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Internal server error";
      console.error(`[API:${req.method} ${req.path}]`, message);

      if (!res.headersSent) {
        res.status(500).json({ error: message });
      }
    }
  };

app.get("/api/admin/dashboard", runVercelHandler(adminDashboardHandler));
app.get("/api/admin/orders", runVercelHandler(adminOrdersHandler));
app.patch("/api/admin/orders", runVercelHandler(adminOrdersHandler));
app.delete("/api/admin/orders", runVercelHandler(adminOrdersHandler));
app.post("/api/mpesa/stkpush", runVercelHandler(stkPushHandler));
app.post("/api/mpesa/callback", runVercelHandler(callbackHandler));
app.get("/api/mpesa/status", runVercelHandler(statusHandler));
app.post("/api/mpesa/simulate", runVercelHandler(simulateHandler));
app.post("/api/mpesa/reconcile", runVercelHandler(reconcileHandler));
app.post("/api/orders/quote", runVercelHandler(quoteHandler));
app.post("/api/orders/checkout", runVercelHandler(checkoutHandler));

app.listen(port, () => {
  console.log(`Local dev backend running at http://localhost:${port}`);
  console.log(`- Admin Dashboard: GET /api/admin/dashboard`);
  console.log(`- Admin Orders: GET/PATCH/DELETE /api/admin/orders`);
  console.log(`- M-Pesa STK Push: POST /api/mpesa/stkpush`);
  console.log(`- M-Pesa Callback: POST /api/mpesa/callback`);
  console.log(`- M-Pesa Status: GET /api/mpesa/status`);
  console.log(`- M-Pesa Simulate: POST /api/mpesa/simulate`);
  console.log(`- M-Pesa Reconcile: POST /api/mpesa/reconcile`);
  console.log(`- Quote: POST /api/orders/quote`);
  console.log(`- Checkout: POST /api/orders/checkout`);
});
