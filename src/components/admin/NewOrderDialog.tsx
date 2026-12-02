import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KENYA_COUNTIES } from "@/lib/counties";

type ProductOption = { id: string; name: string; price: number };
type Line = { productId: string; quantity: number; price: number };

const selectClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
};

// Record a sale made on WhatsApp, by phone or in the shop (walk in).
export function NewOrderDialog({ open, onOpenChange, onCreated }: Props) {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("whatsapp");
  const [county, setCounty] = useState("Nairobi");
  const [address, setAddress] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("mpesa");
  const [paid, setPaid] = useState(false);
  const [mpesaCode, setMpesaCode] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || products.length > 0) return;
    (async () => {
      const { data } = await supabase.from("products").select("id, name, price, discount_price").order("name");
      setProducts(
        ((data || []) as { id: string; name: string; price: number; discount_price: number | null }[]).map((p) => ({
          id: p.id,
          name: p.name,
          price: Number(p.discount_price || p.price || 0),
        })),
      );
    })();
  }, [open, products.length]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const matches = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    if (query.length < 2) return [];
    return products.filter((p) => p.name.toLowerCase().includes(query)).slice(0, 8);
  }, [productSearch, products]);

  const itemsTotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const total = itemsTotal + (Number(deliveryFee) || 0);

  const addProduct = (product: ProductOption) => {
    setLines((prev) => [...prev, { productId: product.id, quantity: 1, price: product.price }]);
    setProductSearch("");
  };

  const updateLine = (index: number, patch: Partial<Line>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const reset = () => {
    setLines([]);
    setCustomerName("");
    setPhone("");
    setEmail("");
    setSource("whatsapp");
    setCounty("Nairobi");
    setAddress("");
    setDeliveryFee("0");
    setPaymentMethod("mpesa");
    setPaid(false);
    setMpesaCode("");
    setAmountPaid("");
    setNotes("");
  };

  const submit = async () => {
    if (!customerName.trim() || !phone.trim()) {
      toast.error("Enter the customer's name and phone number");
      return;
    }
    if (lines.length === 0) {
      toast.error("Add at least one product");
      return;
    }
    if (paid && paymentMethod === "mpesa" && !/^[A-Z0-9]{8,12}$/.test(mpesaCode.trim())) {
      toast.error("Enter the M-Pesa code from the customer's message");
      return;
    }
    setSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Your session has expired. Please sign in again.");

      const response = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone,
          email,
          source,
          county,
          address,
          deliveryFee: Number(deliveryFee) || 0,
          paymentMethod,
          paid,
          mpesaCode,
          amountPaid,
          notes,
          items: lines.map((line) => ({ id: line.productId, quantity: line.quantity, price: line.price })),
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || "Could not save the order");

      toast.success(`Order saved: KSh ${Number(json.total || 0).toLocaleString()}`);
      reset();
      onOpenChange(false);
      onCreated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the order");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New order</DialogTitle>
          <DialogDescription>
            Record a sale made on WhatsApp, by phone or in the shop. It appears in Orders like any website order.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Customer name *</Label>
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone *</Label>
              <Input type="tel" placeholder="0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Email (optional)</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Order came from</Label>
              <select className={selectClass} value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="whatsapp">WhatsApp</option>
                <option value="phone">Phone call</option>
                <option value="walk_in">Walk in (shop)</option>
                <option value="social">Instagram / Facebook / TikTok</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Products *</Label>
            <Input
              placeholder="Search products, e.g. EliteBook 840"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
            {matches.length > 0 && (
              <div className="rounded-md border divide-y">
                {matches.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addProduct(product)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
                  >
                    <span className="line-clamp-1">{product.name}</span>
                    <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
                      KSh {product.price.toLocaleString()} <Plus className="h-4 w-4" />
                    </span>
                  </button>
                ))}
              </div>
            )}
            {lines.map((line, index) => {
              const product = productById.get(line.productId);
              return (
                <div key={index} className="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm">
                  <span className="flex-1 min-w-[160px] font-medium line-clamp-2">{product?.name || "Product"}</span>
                  <Input
                    type="number"
                    min={1}
                    className="w-16"
                    aria-label="Quantity"
                    value={line.quantity}
                    onChange={(e) => updateLine(index, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                  />
                  <Input
                    type="number"
                    min={0}
                    className="w-28"
                    aria-label="Agreed price"
                    value={line.price}
                    onChange={(e) => updateLine(index, { price: Math.max(0, Number(e.target.value) || 0) })}
                  />
                  <Button type="button" variant="ghost" size="icon" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
            {lines.length > 0 ? <p className="text-xs text-muted-foreground">Quantity, then agreed price per item (edit if you gave a discount).</p> : null}
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>County</Label>
              <select className={selectClass} value={county} onChange={(e) => setCounty(e.target.value)}>
                {KENYA_COUNTIES.map((c) => (
                  <option key={c.slug} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Address / pickup</Label>
              <Input placeholder="Town, estate or Shop pickup" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Delivery fee (KSh)</Label>
              <Input type="number" min={0} value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Payment method</Label>
              <select className={selectClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="mpesa">M-Pesa</option>
                <option value="cash">Cash</option>
                <option value="cod">Cash on delivery</option>
                <option value="card">Card</option>
                <option value="bank">Bank transfer</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>M-Pesa code</Label>
              <Input placeholder="e.g. TK12ABC3XY" value={mpesaCode} onChange={(e) => setMpesaCode(e.target.value.toUpperCase().replace(/\s/g, ""))} />
            </div>
            <div className="space-y-1.5">
              <Label>Amount received (KSh)</Label>
              <Input type="number" min={0} placeholder={String(total)} value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
            Payment received and confirmed
          </label>

          <div className="space-y-1.5">
            <Label>Notes (optional)</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="rounded-md bg-muted/50 px-3 py-2 text-sm">
            Order total: <strong>KSh {total.toLocaleString()}</strong>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
