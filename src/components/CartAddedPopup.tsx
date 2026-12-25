import { imageFallback, optimizedImage } from "@/lib/image";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, X } from "lucide-react";
import { CART_ADDED_EVENT, type CartAddedDetail, useCart } from "@/hooks/useCart";

const VISIBLE_MS = 5000;

// "Added to cart" popup: slides in from the right at the bottom of the screen
// (above the mobile bottom menu) with View cart and Checkout buttons.
export const CartAddedPopup = () => {
  const location = useLocation();
  const items = useCart((state) => state.items);
  const [added, setAdded] = useState<CartAddedDetail | null>(null);
  const [open, setOpen] = useState(false);
  const hideTimer = useRef<number | null>(null);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const clearTimer = () => {
    if (hideTimer.current) {
      window.clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  const startTimer = () => {
    clearTimer();
    hideTimer.current = window.setTimeout(() => setOpen(false), VISIBLE_MS);
  };

  useEffect(() => {
    const handleAdded = (event: Event) => {
      const detail = (event as CustomEvent<CartAddedDetail>).detail;
      if (!detail) return;
      setAdded(detail);
      // Re-run the slide-in each time something is added
      setOpen(false);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setOpen(true));
      });
      startTimer();
    };

    window.addEventListener(CART_ADDED_EVENT, handleAdded);
    return () => {
      window.removeEventListener(CART_ADDED_EVENT, handleAdded);
      clearTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close when the customer moves to another page
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  if (!added) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={clearTimer}
      onMouseLeave={startTimer}
      onTouchStart={clearTimer}
      className={`fixed z-[60] right-3 left-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-[380px] rounded-2xl border border-border dark:border-white/15 bg-card text-card-foreground shadow-2xl dark:shadow-black/60 transition-all duration-300 ease-out ${
        open
          ? "translate-x-0 opacity-100"
          : "pointer-events-none translate-x-[110%] opacity-0"
      }`}
    >
      <div className="flex items-start gap-3 p-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted">
          {added.image ? (
            <img src={optimizedImage(added.image, 320)} onError={imageFallback(added.image)} alt={added.name} className="h-full w-full object-cover" />
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> Added to cart
          </p>
          <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{added.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {added.quantity > 1 ? `${added.quantity} × ` : ""}KSh {Number(added.price).toLocaleString()}
            {" · "}
            {itemCount} {itemCount === 1 ? "item" : "items"} in cart
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="-mr-1 -mt-1 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-border dark:border-white/10 p-3">
        <Link
          to="/cart"
          onClick={() => setOpen(false)}
          className="flex h-11 items-center justify-center rounded-xl border border-border dark:border-white/25 text-sm font-semibold text-foreground hover:bg-muted"
        >
          View cart
        </Link>
        <Link
          to="/checkout"
          onClick={() => setOpen(false)}
          className="flex h-11 items-center justify-center rounded-xl bg-primary px-2 text-center text-sm font-bold text-primary-foreground shadow-md hover:bg-primary/90"
        >
          Checkout · KSh {cartTotal.toLocaleString()}
        </Link>
      </div>
    </div>
  );
};
