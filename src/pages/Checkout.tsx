import { imageFallback, optimizedImage } from "@/lib/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Loader2, Lock, MapPin, ShoppingBag, Smartphone, Ticket, Truck, User, X } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SEO } from "@/components/SEO";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { KENYA_COUNTIES } from "@/lib/counties";
import {
  CartItem,
  formatVariantAttributes,
  getCartItemKey,
  useCart,
} from "@/hooks/useCart";
import { supabase } from "@/integrations/supabase/client";
import { getApiErrorMessage, readApiResponse } from "@/lib/api";
import {
  type AppliedCouponSummary,
  type DeliveryZone,
  DELIVERY_ZONE_OPTIONS,
  normalizeCouponCode,
} from "@/lib/checkoutPricing";
import { toast } from "sonner";
import { sendFormEmail } from "@/lib/notify";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^(0[17]\d{8}|254[17]\d{8}|\+254[17]\d{8})$/, {
    message:
      "Please enter a valid Kenyan phone number (e.g., 0712345678 or 254712345678)",
  });

type PaymentPollStatus =
  | "idle"
  | "processing"
  | "polling"
  | "pending_confirmation"
  | "success"
  | "failed";
type PaymentPollResult = "failed" | "paid" | "pending_confirmation" | "retry";

type SanitizedCartItem = {
  id: string;
  quantity: number;
  sku?: string;
  variantAttributes?: Record<string, string>;
  price?: number;
};

type CheckoutQuote = {
  appliedCoupon: AppliedCouponSummary | null;
  couponError: string | null;
  deliveryDistanceKm: number | null;
  deliveryFee: number;
  deliveryZone: DeliveryZone;
  discountAmount: number;
  subtotal: number;
  total: number;
};

const CHECKOUT_SESSION_STORAGE_PREFIX = "techify.checkout-session:";

function createCheckoutSessionId() {
  return crypto.randomUUID();
}

function getCheckoutSessionStorageKey(checkoutContextSignature: string) {
  return `${CHECKOUT_SESSION_STORAGE_PREFIX}${checkoutContextSignature}`;
}

function validateCartItems(items: CartItem[]) {
  if (!items.length) {
    return { error: "Your cart is empty" };
  }

  const seenLineKeys = new Set<string>();
  const sanitizedItems: SanitizedCartItem[] = [];

  for (const item of items) {
    if (!item.id || typeof item.id !== "string") {
      return { error: "Invalid product in cart" };
    }

    if (
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      return {
        error: `Invalid quantity for "${item.name || item.id}"`,
      };
    }

    const lineKey = getCartItemKey(item);

    if (seenLineKeys.has(lineKey)) {
      return {
        error: `Duplicate item found: "${item.name || item.id}"`,
      };
    }

    seenLineKeys.add(lineKey);
    sanitizedItems.push({
      id: item.id,
      quantity: item.quantity,
      sku: item.sku,
      variantAttributes: item.variantAttributes,
      price: typeof item.price === "number" && isFinite(item.price) && item.price > 0 ? item.price : undefined,
    });
  }

  return { sanitizedItems };
}

function getPaymentFailureMessage(paymentStatus: string | undefined) {
  switch (paymentStatus) {
    case "cancelled":
      return "Payment was cancelled on the phone. You can try again when you're ready.";
    case "timeout":
      return "The payment prompt timed out before it was completed.";
    case "failed":
      return "Payment was not completed. Please try again.";
    default:
      return "We could not confirm the payment. Please try again.";
  }
}

function formatMoney(value: number) {
  return `KSh ${value.toLocaleString()}`;
}

export default function Checkout() {
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const submittingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const autoRetriedRef = useRef(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [overlayOpen, setOverlayOpen] = useState(false);
  const checkoutSessionIdRef = useRef(createCheckoutSessionId());
  const [authReady, setAuthReady] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [completedOrderDetails, setCompletedOrderDetails] = useState<{
    orderId: string;
    mpesaCode?: string;
    total: number;
  } | null>(null);

  // Delivery details state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nameMissing, setNameMissing] = useState(false);
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Nairobi");

  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Processing...");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentPollStatus>("idle");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>("shop_pickup");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);

  const cartSignature = useMemo(
    () =>
      items
        .map((item) => `${getCartItemKey(item)}:${item.quantity}`)
        .sort()
        .join("|"),
    [items],
  );

  const checkoutContextSignature = useMemo(
    () =>
      [
        cartSignature,
        deliveryZone,
        appliedCouponCode ?? "",
      ].join("|"),
    [appliedCouponCode, cartSignature, deliveryZone],
  );

  const displayedSubtotal = quote?.subtotal ?? total();
  const displayedDeliveryFee = quote?.deliveryFee ?? 0;
  const displayedDiscount = quote?.discountAmount ?? 0;
  const displayedTotal = quote?.total ?? displayedSubtotal;
  const appliedCoupon = quote?.appliedCoupon ?? null;

  useEffect(() => {
    if (!checkoutContextSignature) {
      checkoutSessionIdRef.current = createCheckoutSessionId();
      return;
    }

    const storageKey = getCheckoutSessionStorageKey(checkoutContextSignature);
    const storedSessionId = sessionStorage.getItem(storageKey);
    const nextSessionId = storedSessionId || createCheckoutSessionId();

    checkoutSessionIdRef.current = nextSessionId;
    sessionStorage.setItem(storageKey, nextSessionId);

    Object.keys(sessionStorage)
      .filter(
        (key) =>
          key.startsWith(CHECKOUT_SESSION_STORAGE_PREFIX) && key !== storageKey,
      )
      .forEach((key) => sessionStorage.removeItem(key));
  }, [checkoutContextSignature]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        setIsLoggedIn(true);
        setEmail(session.user.email || "");
        const { data: profile } = await supabase
          .from("profiles")
          .select("phone, first_name, last_name")
          .eq("id", session.user.id)
          .maybeSingle();

        if (profile) {
          if (profile.phone) {
            setPhone(profile.phone);
            setUserPhone(profile.phone);
          }
          if (profile.first_name) setFirstName(profile.first_name);
          if (profile.last_name) setLastName(profile.last_name);
        }
      }

      setAuthReady(true);
    });
  }, []);

  const validatePhone = (value: string) => {
    try {
      phoneSchema.parse(value);
      setPhoneError(null);
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        setPhoneError(error.errors[0]?.message || "Invalid phone number");
      }

      return false;
    }
  };

  const handlePhoneChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value.replace(/\s/g, "");
    setPhone(value);

    if (value) {
      validatePhone(value);
    } else {
      setPhoneError(null);
    }
  };

  const clearCheckoutSession = () => {
    if (!checkoutContextSignature) {
      return;
    }

    sessionStorage.removeItem(
      getCheckoutSessionStorageKey(checkoutContextSignature),
    );
    checkoutSessionIdRef.current = createCheckoutSessionId();
  };

  const loadQuote = useCallback(
    async (
      couponCodeToUse: string | null,
      options?: { announceCouponResult?: boolean },
    ) => {
      const cartValidation = validateCartItems(items);
      if (cartValidation.error) {
        setQuote(null);
        setQuoteError(cartValidation.error);
        return null;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      setQuoteLoading(true);
      setQuoteError(null);

      try {
        const normalizedCoupon = normalizeCouponCode(couponCodeToUse);
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };

        if (session) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }

        const response = await fetch("/api/orders/quote", {
          body: JSON.stringify({
            cartItems: cartValidation.sanitizedItems,
            couponCode: normalizedCoupon || undefined,
            deliveryZone,
          }),
          headers,
          method: "POST",
        });

        const data = await readApiResponse<CheckoutQuote>(
          response,
          "Failed to calculate checkout total",
        );

        if (!response.ok) {
          throw new Error(
            getApiErrorMessage(data, "Failed to calculate checkout total"),
          );
        }

        const nextQuote: CheckoutQuote = {
          appliedCoupon: data.appliedCoupon ?? null,
          couponError: data.couponError ?? null,
          deliveryDistanceKm: data.deliveryDistanceKm ?? null,
          deliveryFee: Number(data.deliveryFee || 0),
          deliveryZone: (data.deliveryZone || deliveryZone) as DeliveryZone,
          discountAmount: Number(data.discountAmount || 0),
          subtotal: Number(data.subtotal || 0),
          total: Number(data.total || 0),
        };

        setQuote(nextQuote);

        if (normalizedCoupon) {
          if (nextQuote.appliedCoupon) {
            setAppliedCouponCode(nextQuote.appliedCoupon.code);
            setCouponCode(nextQuote.appliedCoupon.code);

            if (options?.announceCouponResult) {
              toast.success(`${nextQuote.appliedCoupon.code} applied.`);
            }
          } else {
            setAppliedCouponCode(null);

            if (options?.announceCouponResult && nextQuote.couponError) {
              toast.error(nextQuote.couponError);
            }
          }
        } else {
          setAppliedCouponCode(null);
        }

        return nextQuote;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Failed to calculate checkout total";
        setQuoteError(message);

        if (options?.announceCouponResult) {
          toast.error(message);
        }

        return null;
      } finally {
        setQuoteLoading(false);
      }
    },
    [deliveryZone, items],
  );

  useEffect(() => {
    if (!authReady || items.length === 0) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void loadQuote(appliedCouponCode);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [appliedCouponCode, authReady, items.length, loadQuote]);

  const handleApplyCoupon = async () => {
    const normalizedCoupon = normalizeCouponCode(couponCode);

    if (!normalizedCoupon) {
      toast.error("Enter a coupon code to apply.");
      return;
    }

    await loadQuote(normalizedCoupon, { announceCouponResult: true });
  };

  const handleRemoveCoupon = async () => {
    setCouponCode("");
    setAppliedCouponCode(null);
    await loadQuote(null);
  };

  const pollPaymentStatus = async (
    orderId: string,
    maxAttempts = 30,
  ): Promise<PaymentPollResult> => {
    setPaymentStatus("polling");

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 3000));

      try {
        const response = await fetch(`/api/mpesa/status?orderId=${orderId}`);
        if (!response.ok) {
          continue;
        }

        const order = await readApiResponse<{
          mpesaCode?: string;
          paymentStatus?: string;
        }>(response, "Failed to confirm payment status");
        if (order?.paymentStatus === "paid") {
          setPaymentStatus("success");
          setCompletedOrderDetails({
            orderId,
            mpesaCode: order.mpesaCode,
            total: quote?.total || 0,
          });
          toast.success("Payment received successfully!");
          clearCheckoutSession();
          clearCart();

          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (session) {
            setTimeout(() => navigate("/orders"), 2500);
          }
          return "paid";
        }

        // Safaricom sometimes cannot reach the phone on the first try. Send the prompt once more automatically.
          if (order?.paymentStatus === "timeout" && !autoRetriedRef.current) {
            autoRetriedRef.current = true;
            return "retry";
          }

          if (["failed", "cancelled", "timeout"].includes(order?.paymentStatus)) {
            setPaymentStatus("failed");
            setPaymentMessage(getPaymentFailureMessage(order?.paymentStatus));
            return "failed";
          }
      } catch (error) {
        console.error("Polling error:", error);
      }
    }

    setPaymentStatus("pending_confirmation");
    setPaymentMessage(
      "We have not received confirmation from M-Pesa yet. If you did not get a prompt, send it again. You will not be charged twice.",
    );
    return "pending_confirmation";
  };

  const focusField = (id: string) => {
    const field = document.getElementById(id) as HTMLInputElement | null;
    if (!field) return;
    field.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => field.focus({ preventScroll: true }), 400);
  };

  const handleCheckout = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const cartValidation = validateCartItems(items);
    if (cartValidation.error) {
      toast.error(cartValidation.error);
      return;
    }

    // Take the customer straight to whatever is missing.
    if (!firstName.trim()) {
      setNameMissing(true);
      toast.error("Please enter your full name first");
      focusField("fullName");
      return;
    }

    if (!validatePhone(phone)) {
      toast.error("Please enter a valid M-Pesa phone number");
      focusField("contactPhone");
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    const latestQuote = await loadQuote(appliedCouponCode);
    if (!latestQuote) {
      toast.error("We could not confirm your total. Please check checkout details and try again.");
      return;
    }

    if (appliedCouponCode && latestQuote.couponError) {
      toast.error(latestQuote.couponError);
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setLoadingLabel("Sending the M-Pesa prompt to your phone...");
    setPaymentStatus("processing");
    setPaymentMessage("");
    setOverlayOpen(true);

    try {
      const normalizedPhone = phone.trim();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (session) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const response = await fetch("/api/orders/checkout", {
        body: JSON.stringify({
          cartItems: cartValidation.sanitizedItems,
          checkoutSessionId: checkoutSessionIdRef.current,
          couponCode: appliedCouponCode || undefined,
          deliveryZone,
          phone: normalizedPhone,
          deliveryDetails: {
            address,
            city,
            email,
            firstName,
            lastName,
          },
        }),
        headers,
        method: "POST",
      });

      const data = await readApiResponse<{
        alreadyPaid?: boolean;
        error?: string;
        message?: string;
        orderId?: string;
      }>(response, "Failed to start checkout");
      if (!response.ok) {
        throw new Error(getApiErrorMessage(data, "Failed to start checkout"));
      }

      if (data.alreadyPaid) {
        setPaymentStatus("success");
        setCompletedOrderDetails({
          orderId: data.orderId || "",
          total: quote?.total || 0,
        });
        clearCheckoutSession();
        clearCart();
        toast.success("This order has already been paid.");
        if (session) {
          setTimeout(() => navigate("/orders"), 1200);
        }
        return;
      }

      toast.success(
        data.message || "M-Pesa prompt sent. Check your phone to complete payment.",
      );

      if (!data.orderId) {
        throw new Error("Checkout started but no order reference was returned.");
      }

      // Email a copy of the new order to the sales inbox (does not block payment).
      void sendFormEmail("New website order", {
        Order: `#${data.orderId.slice(0, 8).toUpperCase()}`,
        Customer: [firstName, lastName].filter(Boolean).join(" "),
        Phone: normalizedPhone,
        Email: email,
        County: city,
        Address: address,
        Delivery: DELIVERY_ZONE_OPTIONS.find((option) => option.value === deliveryZone)?.label || deliveryZone,
        Items: items.map((item) => `${item.quantity} x ${item.name}`).join("; "),
        Total: formatMoney(latestQuote.total),
        Coupon: appliedCouponCode || "",
      });

      setLoadingLabel("Waiting for you to enter your M-Pesa PIN...");
      const pollResult = await pollPaymentStatus(data.orderId);
      if (pollResult === "retry") {
        setPaymentStatus("processing");
        setLoadingLabel("Your phone did not respond. Sending the prompt again...");
        submittingRef.current = false;
        window.setTimeout(() => formRef.current?.requestSubmit(), 1500);
        return;
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create order";
      setPaymentStatus("failed");
      setPaymentMessage(message);
    } finally {
      setLoading(false);
      setLoadingLabel("Processing...");
      submittingRef.current = false;
    }
  };

  const submitDisabled =
    loading ||
    quoteLoading ||
    !!phoneError ||
    !!quoteError ||
    items.length === 0 ||
    !quote;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Checkout"
        description="Complete your purchase securely with M-Pesa payment."
        keywords="checkout, payment, m-pesa, online shopping, Kenya"
      />
      {/* Payment progress: always visible on top so the customer never has to scroll to see it */}
      {overlayOpen && ["processing", "polling", "failed", "pending_confirmation"].includes(paymentStatus) ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-live="polite">
          <div className="relative w-full max-w-md rounded-2xl bg-background p-6 text-center shadow-2xl">
            {paymentStatus === "failed" || paymentStatus === "pending_confirmation" ? (
              <button
                type="button"
                onClick={() => setOverlayOpen(false)}
                className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            ) : null}

            {paymentStatus === "processing" ? (
              <>
                <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin text-primary" />
                <h2 className="mb-1 text-lg font-bold">
                  {loadingLabel === "Processing..." ? "Sending the M-Pesa prompt again..." : loadingLabel}
                </h2>
                <p className="text-sm text-muted-foreground">Please keep this page open.</p>
              </>
            ) : null}

            {paymentStatus === "polling" ? (
              <>
                <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366]/30" />
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#25D366] text-white">
                    <Smartphone className="h-8 w-8" />
                  </span>
                </div>
                <h2 className="mb-1 text-lg font-bold">Check your phone</h2>
                <p className="text-sm text-muted-foreground">
                  An M-Pesa prompt has been sent to <span className="font-semibold text-foreground">{phone}</span>. Enter your
                  M-Pesa PIN to pay <span className="font-semibold text-foreground">{formatMoney(displayedTotal)}</span>.
                </p>
                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Waiting for confirmation, this can take up to a minute.
                </p>
              </>
            ) : null}

            {paymentStatus === "failed" || paymentStatus === "pending_confirmation" ? (
              <>
                <AlertCircle className="mx-auto mb-3 h-12 w-12 text-amber-500" />
                <h2 className="mb-1 text-lg font-bold">
                  {paymentStatus === "failed" ? "Payment not completed" : "Still waiting for M-Pesa"}
                </h2>
                <p className="mb-5 text-sm text-muted-foreground">
                  {paymentMessage || "We could not confirm the payment."} You will not be charged twice.
                </p>
                <Button
                  type="button"
                  className="h-12 w-full text-base font-semibold"
                  disabled={loading}
                  onClick={() => formRef.current?.requestSubmit()}
                >
                  Send M-Pesa prompt again
                </Button>
                <p className="mt-3 text-xs text-muted-foreground">
                  Make sure your phone is on, unlocked and has network, then try again.
                </p>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      <Navbar />

      <div className="container mx-auto px-4 py-6 sm:py-8 overflow-x-hidden">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6 border-b pb-4 mb-6 sm:mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold">Checkout</h1>
            {!isLoggedIn ? (
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-right">
                No account needed, check out as a guest.{" "}
<span className="whitespace-nowrap">Have an account?{" "}<a href="/auth?redirect=/checkout" className="text-primary underline font-medium">Log in</a></span>
              </p>
            ) : null}
          </div>

          {paymentStatus === "success" ? (
            <Card className="max-w-xl mx-auto">
              <CardContent className="space-y-6 py-8 text-center">
                <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
                <div>
                  <h3 className="text-2xl font-bold text-foreground">Payment Successful!</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Thank you for your purchase with Techify Kenya.
                  </p>
                </div>

                {completedOrderDetails ? (
                  <div className="rounded-xl border bg-muted/30 p-4 text-left space-y-2 text-sm">
                    <div className="flex justify-between border-b pb-2">
                      <span className="text-muted-foreground">Order Reference:</span>
                      <span className="font-mono font-bold">#{completedOrderDetails.orderId.slice(0, 8).toUpperCase()}</span>
                    </div>
                    {completedOrderDetails.mpesaCode ? (
                      <div className="flex justify-between border-b pb-2">
                        <span className="text-muted-foreground">M-Pesa Code:</span>
                        <span className="font-mono font-bold text-emerald-600">{completedOrderDetails.mpesaCode}</span>
                      </div>
                    ) : null}
                    {completedOrderDetails.total > 0 ? (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Total Amount:</span>
                        <span className="font-bold">{formatMoney(completedOrderDetails.total)}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {!isLoggedIn ? (
                  <Alert className="bg-amber-500/10 border-amber-500/20 text-left">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-xs text-amber-800 dark:text-amber-300">
                      You checked out as a guest. Please save your Order Reference ID above for reference. You can create an account using your phone number to track orders.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Redirecting to your orders history...
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:justify-center pt-2">
                  <Button onClick={() => navigate("/")} variant="outline">
                    Continue Shopping
                  </Button>
                  {isLoggedIn ? (
                    <Button onClick={() => navigate("/orders")}>
                      View My Orders
                    </Button>
                  ) : (
                    <Button onClick={() => navigate("/auth")}>
                      Sign Up / Log In
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <form ref={formRef} onSubmit={handleCheckout} className="grid grid-cols-1 gap-6 md:grid-cols-12 lg:gap-8">
              {/* Left Column - Delivery & Payment Form */}
              <div className="min-w-0 space-y-6 md:col-span-7">

                {/* 1. Contact & Delivery Info */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <User className="h-5 w-5 text-primary" />
                      1. Your details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Full name</Label>
                      <Input
                        id="fullName"
                        autoComplete="name"
                        placeholder="e.g. Jane Wanjiku"
                        aria-invalid={nameMissing}
                        className={nameMissing ? "border-destructive ring-2 ring-destructive/30" : ""}
                        value={[firstName, lastName].filter(Boolean).join(" ")}
                        onChange={(e) => {
                          const [first, ...rest] = e.target.value.replace(/^\s+/, "").split(" ");
                          setFirstName(first || "");
                          if (first) setNameMissing(false);
                          setLastName(rest.join(" "));
                        }}
                      />
                      {nameMissing ? (
                        <p className="text-sm font-medium text-destructive">Please enter your full name so we can deliver your order.</p>
                      ) : null}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="contactPhone">Phone number (M-Pesa)</Label>
                      <Input
                        id="contactPhone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="0712345678"
                        value={phone}
                        onChange={handlePhoneChange}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="county">County</Label>
                        <select
                          id="county"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                          {KENYA_COUNTIES.map((county) => (
                            <option key={county.slug} value={county.name}>
                              {county.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="address">Town / estate / building</Label>
                        <Input
                          id="address"
                          autoComplete="street-address"
                          placeholder="e.g. Westlands, Mpaka Road"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email">Email (optional, for your receipt)</Label>
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Shipping Method Selection */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Truck className="h-5 w-5 text-primary" />
                      2. Shipping Method
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {DELIVERY_ZONE_OPTIONS.map((option) => {
                        const isSelected = deliveryZone === option.value;
                        return (
                          <label
                            key={option.value}
                            className={`flex items-start gap-3 p-3 sm:gap-3.5 sm:p-3.5 rounded-xl border cursor-pointer transition-all ${
                              isSelected
                                ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                                : "border-border hover:bg-accent/50"
                            }`}
                          >
                            <input
                              type="radio"
                              name="deliveryZone"
                              value={option.value}
                              checked={isSelected}
                              onChange={() => setDeliveryZone(option.value)}
                              className="mt-1 h-4 w-4 text-primary focus:ring-primary"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm text-foreground leading-snug">
                                {option.label}
                              </div>
                              {option.subtext ? (
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  {option.subtext}
                                </div>
                              ) : null}
                            </div>
                            <span className={`font-bold text-sm shrink-0 ml-2 ${option.fee === 0 ? "text-emerald-600" : "text-primary"}`}>
                              {option.fee === 0 ? "FREE" : formatMoney(option.fee)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                {/* 3. M-Pesa Payment */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Lock className="h-5 w-5 text-primary" />
                      3. M-Pesa Payment
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {paymentStatus === "polling" ? (
                      <div className="space-y-4 py-8 text-center">
                        <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
                        <h3 className="text-lg font-semibold">
                          Waiting for M-Pesa payment...
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Please check your phone and enter your M-Pesa PIN to complete the payment.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="phone">M-Pesa Phone Number</Label>
                          <Input
                            id="phone"
                            type="tel"
                            placeholder="0712345678"
                            value={phone}
                            onChange={handlePhoneChange}
                            required
                            className={phoneError ? "border-destructive" : ""}
                            aria-describedby={phoneError ? "phone-error" : "phone-hint"}
                          />

                          {phoneError ? (
                            <p
                              id="phone-error"
                              className="flex items-center gap-1 text-sm text-destructive"
                            >
                              <AlertCircle className="h-4 w-4" />
                              {phoneError}
                            </p>
                          ) : null}

                          <p id="phone-hint" className="text-xs text-muted-foreground">
                            You will receive an STK prompt on your phone to authorize payment.
                          </p>
                        </div>

                        {userPhone && phone !== userPhone ? (
                          <Alert>
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription className="text-xs">
                              This phone number differs from your profile. Make sure you have access to it.
                            </AlertDescription>
                          </Alert>
                        ) : null}

                        <Button
                          type="submit"
                          className="w-full h-12 text-base font-semibold"
                          size="lg"
                          disabled={submitDisabled}
                        >
                          {loading ? (
                            <>
                              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                              {loadingLabel}
                            </>
                          ) : quoteLoading ? (
                            <>
                              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                              Calculating total...
                            </>
                          ) : (
                            `Pay ${formatMoney(displayedTotal)} via M-Pesa`
                          )}
                        </Button>

                        {paymentStatus === "failed" ? (
                          <Alert variant="destructive">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription className="text-xs">
                              Payment was not confirmed. You can retry safely without creating duplicate orders.
                            </AlertDescription>
                          </Alert>
                        ) : null}

                        {paymentStatus === "pending_confirmation" ? (
                          <Alert>
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription className="text-xs">
                              Your order is waiting for final confirmation. Retrying will continue with the same order.
                            </AlertDescription>
                          </Alert>
                        ) : null}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Order Summary */}
              <div className="order-first min-w-0 space-y-6 md:order-none md:col-span-5 md:sticky md:top-24 md:self-start">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <ShoppingBag className="h-5 w-5 text-primary" />
                      Order Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {items.map((item) => (
                        <div
                          key={getCartItemKey(item)}
                          className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0"
                        >
                          {item.image ? (
                            <img
                              src={optimizedImage(item.image, 320)} onError={imageFallback(item.image)}
                              alt={item.name}
                              className="h-12 w-12 object-cover rounded-md border shrink-0"
                            />
                          ) : null}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium leading-tight line-clamp-2 break-words">{item.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Qty: {item.quantity}</p>
                            {formatVariantAttributes(item.variantAttributes).length > 0 ? (
                              <p className="text-xs text-muted-foreground">
                                {formatVariantAttributes(item.variantAttributes).join(", ")}
                              </p>
                            ) : null}
                          </div>
                          <span className="font-semibold text-sm shrink-0">
                            {formatMoney(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 border-t pt-4">
                      <details className="space-y-2" open={Boolean(appliedCouponCode)}>
                        <summary className="cursor-pointer list-none text-xs font-medium text-primary hover:underline">Have a coupon code?</summary>
                        <Label htmlFor="coupon-code" className="sr-only">Coupon code</Label>
                        <div className="flex gap-2 [&>div]:min-w-0 [&>div]:flex-1">
                          <Input
                            id="coupon-code"
                            placeholder="e.g. SAVE500"
                            value={couponCode}
                            onChange={(event) =>
                              setCouponCode(event.target.value.toUpperCase())
                            }
                            className="h-9 min-w-0 flex-1 text-xs"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleApplyCoupon}
                            disabled={quoteLoading || !couponCode.trim()}
                          >
                            Apply
                          </Button>
                          {appliedCouponCode ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={handleRemoveCoupon}
                              disabled={quoteLoading}
                            >
                              Remove
                            </Button>
                          ) : null}
                        </div>

                        {appliedCoupon ? (
                          <div className="flex items-center gap-2 text-xs text-emerald-700">
                            <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                              <Ticket className="mr-1 h-3 w-3" />
                              {appliedCoupon.code}
                            </Badge>
                            <span>Applied!</span>
                          </div>
                        ) : quote?.couponError ? (
                          <p className="text-xs text-destructive">{quote.couponError}</p>
                        ) : null}
                      </details>

                      {quoteError ? (
                        <Alert variant="destructive">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription className="text-xs">{quoteError}</AlertDescription>
                        </Alert>
                      ) : null}

                      <div className="space-y-2 border-t pt-3 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                          <span>Items subtotal</span>
                          <span className="font-medium text-foreground">{formatMoney(displayedSubtotal)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>Shipping fee</span>
                          <span className="font-medium text-foreground">
                            {displayedDeliveryFee === 0 ? "FREE" : formatMoney(displayedDeliveryFee)}
                          </span>
                        </div>
                        {displayedDiscount > 0 ? (
                          <div className="flex justify-between text-emerald-600">
                            <span>Discount</span>
                            <span className="font-semibold">-{formatMoney(displayedDiscount)}</span>
                          </div>
                        ) : null}
                        <div className="flex justify-between border-t pt-3 text-lg font-bold">
                          <span>Total</span>
                          <span className="text-primary">
                            {quoteLoading && !quote ? "Calculating..." : formatMoney(displayedTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      size="lg"
                      className="hidden h-12 w-full text-base font-semibold md:flex"
                      disabled={submitDisabled}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          {loadingLabel}
                        </>
                      ) : (
                        `Pay ${formatMoney(displayedTotal)} via M-Pesa`
                      )}
                    </Button>
                    <p className="hidden text-center text-xs text-muted-foreground md:block">
                      Enter your name and M-Pesa number, then pay. You will get a prompt on your phone.
                    </p>
                  </CardContent>
                </Card>
              </div>
              {/* Mobile: keep the Pay button in view while the customer fills in details */}
              {paymentStatus !== "polling" ? (
                <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t bg-background/95 px-4 py-3 shadow-[0_-6px_16px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
                  <div className="mx-auto flex max-w-6xl items-center gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] leading-none text-muted-foreground">Total</p>
                      <p className="mt-1 whitespace-nowrap text-base font-bold text-primary">
                        {quoteLoading && !quote ? "..." : formatMoney(displayedTotal)}
                      </p>
                    </div>
                    <Button type="submit" className="h-11 flex-1 text-sm font-semibold" disabled={submitDisabled}>
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {loadingLabel}
                        </>
                      ) : (
                        "Pay now with M-Pesa"
                      )}
                    </Button>
                  </div>
                </div>
              ) : null}
              <div className="h-20 md:hidden" aria-hidden="true" />
            </form>
          )}
        </div>
      </div>
    </div>
  );
                      }
