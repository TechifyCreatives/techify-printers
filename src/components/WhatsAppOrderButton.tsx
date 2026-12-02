import type { MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { BRAND_DOMAIN, BRAND_NAME, SUPPORT_WHATSAPP_NUMBER } from "@/lib/site";

export interface WhatsAppOrderItem {
  id: string;
  name: string;
  sizeMl?: number | null;
  price?: number | null;
  /** Use when there is no single price, e.g. a price range on listing cards */
  priceLabel?: string;
  quantity?: number;
}

export function buildWhatsAppOrderUrl(item: WhatsAppOrderItem): string {
  const qty = item.quantity && item.quantity > 1 ? `${item.quantity} x ` : "";
  const sizeInName = item.sizeMl
    ? new RegExp(`\\b${item.sizeMl}\\s*ml\\b`, "i").test(item.name)
    : false;
  const size = item.sizeMl && !sizeInName ? ` ${item.sizeMl}ml` : "";
  const price =
    item.priceLabel ?? (item.price ? `KSh ${Number(item.price).toLocaleString()}` : "");
  const link = `https://www.${BRAND_DOMAIN}/products/${item.id}`;

  const message = [
    `Hi ${BRAND_NAME}, I'd like to order:`,
    `${qty}${item.name}${size}${price ? `, ${price}` : ""}`,
    link,
  ].join("\n");

  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Official WhatsApp glyph */
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

type Tracker = (...args: unknown[]) => void;

function trackWhatsAppOrder(item: WhatsAppOrderItem) {
  // Log the tap so admins can see WhatsApp interest on the Orders page
  try {
    void (supabase as any)
      .from("whatsapp_clicks")
      .insert({
        product_id: item.id,
        product_name: item.name,
        size_ml: item.sizeMl ?? null,
        price: item.price ?? null,
        page: window.location.pathname,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    // never block the WhatsApp redirect
  }

  const w = window as unknown as { fbq?: Tracker; gtag?: Tracker };
  const value = item.price ? Number(item.price) : undefined;
  try {
    w.fbq?.("track", "Contact", {
      content_ids: [item.id],
      content_name: item.name,
      value,
      currency: "KES",
    });
    w.gtag?.("event", "whatsapp_order_click", {
      item_id: item.id,
      item_name: item.name,
      value,
      currency: "KES",
    });
  } catch {
    // tracking must never block the order
  }
}

interface WhatsAppOrderButtonProps {
  item: WhatsAppOrderItem;
  variant?: "full" | "icon";
  className?: string;
  disabled?: boolean;
}

export function WhatsAppOrderButton({
  item,
  variant = "full",
  className,
  disabled,
}: WhatsAppOrderButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    // Cards are wrapped in links, so stop the click from opening the product page
    e.preventDefault();
    e.stopPropagation();
    trackWhatsAppOrder(item);
    window.open(buildWhatsAppOrderUrl(item), "_blank", "noopener,noreferrer");
  };

  if (variant === "icon") {
    return (
      <Button
        type="button"
        size="icon"
        onClick={handleClick}
        disabled={disabled}
        aria-label={`Order ${item.name} via WhatsApp`}
        title="Order via WhatsApp"
        className={cn(
          "shrink-0 rounded-xl bg-[#25D366] text-white hover:bg-[#1fbd59]",
          className,
        )}
      >
        <WhatsAppIcon className="h-5 w-5" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="lg"
      onClick={handleClick}
      disabled={disabled}
      className={cn(
        "w-full py-6 text-base font-semibold bg-[#25D366] text-white hover:bg-[#1fbd59]",
        className,
      )}
    >
      <WhatsAppIcon className="mr-2 h-5 w-5" />
      Order via WhatsApp
    </Button>
  );
}
