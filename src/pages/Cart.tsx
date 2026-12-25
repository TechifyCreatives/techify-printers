import { imageFallback, optimizedImage } from "@/lib/image";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Minus, Plus, Trash2 } from "lucide-react";
import {
  formatVariantAttributes,
  getCartItemKey,
  useCart,
} from "@/hooks/useCart";
import { Link, useNavigate } from "react-router-dom";
import { SEO } from "@/components/SEO";

export default function Cart() {
  const { items, updateQuantity, removeItem, total } = useCart();
  const navigate = useNavigate();

  const handleCheckout = () => {
    // Guest checkout: no account needed.
    navigate("/checkout");
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-12">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="mb-4 text-2xl font-bold sm:text-3xl">Your Cart is Empty</h1>
            <p className="mb-6 text-muted-foreground">Add some products to get started</p>
            <Button asChild>
              <Link to="/products">Browse Products</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Shopping Cart"
        description="Review your shopping cart and proceed to checkout. Secure payment with M-Pesa."
        keywords="cart, shopping cart, checkout, online shopping"
        noIndex
      />
      <Navbar />

      <div className="container mx-auto overflow-x-hidden px-4 pb-24 pt-6 sm:py-8 md:pb-8">
        <h1 className="mb-5 text-2xl font-bold sm:mb-8 sm:text-3xl">Shopping Cart</h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          <div className="min-w-0 space-y-3 sm:space-y-4 lg:col-span-2">
            {items.map((item) => {
              const details = formatVariantAttributes(item.variantAttributes);
              return (
                <Card key={getCartItemKey(item)}>
                  <CardContent className="p-3 sm:p-5">
                    <div className="flex gap-3 sm:gap-4">
                      <Link
                        to={`/products/${item.id}`}
                        className="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white sm:h-24 sm:w-24"
                      >
                        {item.image ? (
                          <img src={optimizedImage(item.image, 320)} onError={imageFallback(item.image)} alt={item.name} className="h-full w-full object-contain p-1" />
                        ) : (
                          <span className="text-2xl">💻</span>
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link to={`/products/${item.id}`}>
                          <h3 className="mb-1 line-clamp-2 break-words text-sm font-semibold leading-snug hover:text-primary sm:text-base">
                            {item.name}
                          </h3>
                        </Link>
                        {details.length > 0 ? (
                          <p className="mb-1 line-clamp-2 break-words text-xs text-muted-foreground">
                            {details.join(", ")}
                          </p>
                        ) : null}
                        <p className="mb-2 text-base font-bold text-primary sm:text-lg">
                          KSh {item.price.toLocaleString()}
                          {item.quantity > 1 ? (
                            <span className="ml-2 text-xs font-medium text-muted-foreground">
                              Total KSh {(item.price * item.quantity).toLocaleString()}
                            </span>
                          ) : null}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              aria-label="Reduce quantity"
                              onClick={() =>
                                updateQuantity(item.id, item.quantity - 1, item.sku, item.variantAttributes)
                              }
                            >
                              <Minus className="h-4 w-4" />
                            </Button>
                            <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              aria-label="Increase quantity"
                              onClick={() =>
                                updateQuantity(item.id, item.quantity + 1, item.sku, item.variantAttributes)
                              }
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeItem(item.id, item.sku, item.variantAttributes)}
                            className="h-8 px-2 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="mr-1 h-4 w-4" />
                            Remove
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="min-w-0">
            <Card className="lg:sticky lg:top-24">
              <CardContent className="space-y-4 p-4 sm:p-6">
                <h2 className="text-lg font-bold sm:text-xl">Order Summary</h2>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium">KSh {total().toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="shrink-0 text-muted-foreground">Delivery</span>
                    <span className="text-right text-xs font-medium sm:text-sm">Calculated at checkout</span>
                  </div>
                  <div className="mt-2 border-t pt-2">
                    <div className="flex justify-between gap-4 text-lg font-bold">
                      <span>Items Total</span>
                      <span className="text-primary">KSh {total().toLocaleString()}</span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Choose your delivery area at checkout. Pay with M-Pesa, no account needed.
                    </p>
                  </div>
                </div>

                <Button className="w-full" size="lg" onClick={handleCheckout}>
                  Proceed to Checkout
                </Button>
                <Button variant="outline" className="w-full" asChild>
                  <Link to="/products">Continue Shopping</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Mobile: checkout button always in reach */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t bg-background/95 px-4 py-3 shadow-[0_-6px_16px_rgba(0,0,0,0.08)] backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="text-[11px] leading-none text-muted-foreground">Items total</p>
            <p className="mt-1 whitespace-nowrap text-base font-bold text-primary">KSh {total().toLocaleString()}</p>
          </div>
          <Button className="h-11 flex-1 font-semibold" onClick={handleCheckout}>
            Checkout
          </Button>
        </div>
      </div>
    </div>
  );
}
