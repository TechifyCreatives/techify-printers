import type { VercelRequest, VercelResponse } from "@vercel/node";
import { buildCheckoutQuote } from "../../server/utils/checkout.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const {
      cartItems,
      couponCode,
      deliveryDistanceKm,
      deliveryZone,
    } = req.body || {};

    const quoteResult = await buildCheckoutQuote({
      cartItems,
      couponCode,
      deliveryDistanceKm,
      deliveryZone,
    });

    if (quoteResult.error || !quoteResult.quote) {
      return res.status(400).json({
        error: quoteResult.error || "Unable to calculate checkout pricing",
      });
    }

    const { quote } = quoteResult;

    return res.status(200).json({
      appliedCoupon: quote.appliedCoupon,
      couponError: quote.couponError,
      deliveryDistanceKm: quote.deliveryDistanceKm,
      deliveryFee: quote.deliveryFee,
      deliveryZone: quote.deliveryZone,
      discountAmount: quote.discountAmount,
      subtotal: quote.subtotal,
      total: quote.total,
    });
  } catch (error) {
    console.error("[CHECKOUT_QUOTE]", error);
    return res.status(500).json({ error: "Failed to calculate checkout pricing" });
  }
}
