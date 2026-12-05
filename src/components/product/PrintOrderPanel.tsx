import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";
import { ShoppingCart } from "lucide-react";

// Pricing config imported verbatim from printshop (the "pske" object).
type Choice = { label: string; price_modifier: number };
type OptionGroup = { name: string; type?: string; required?: boolean; choices: Choice[] };
type Tier = { quantity: number; label?: string; price: number };
type RunGroup = { variation_label: string; tiers: Tier[] };
type SizeCalc = {
  type: "size";
  unit: string;
  price_per_squnit: number;
  min_width: number; max_width: number;
  min_height: number; max_height: number;
};
type BookSize = { name: string; bw_price: number; color_price: number };
type Named = { name: string; price: number };
type QtyTier = { min: number; max: number; discount: number };
type BookCalc = {
  type: "book";
  base_price?: number;
  sizes: BookSize[];
  covers: Named[];
  bindings: Named[];
  qty_tiers?: QtyTier[];
};
type Pske = {
  source?: string;
  product_type?: string;
  vat_rate?: number;
  calculator?: SizeCalc | BookCalc | string | null;
  options?: OptionGroup[];
  print_runs?: { enabled?: boolean; groups?: RunGroup[] } | null;
};
interface PrintOrderProduct {
  id: string;
  name: string;
  price: number;
  images?: string[] | null;
  sku?: string | null;
  pricing_config?: Pske | null;
}
interface PrintOrderPanelProps { product: PrintOrderProduct | null; ; onStateChange?: (s: { total: number; addToCart: () => void }) => void }

const DELIVERY = [
  { label: "Pickup, Techify Printers Nairobi CBD", price: 0 },
  { label: "Nairobi delivery (same or next day)", price: 300 },
  { label: "Countrywide courier (1 to 3 days)", price: 500 },
];
const TURNAROUNDS = [
  { label: "Standard, 3 days", add: 0 },
  { label: "Express, 2 days", add: 500 },
  { label: "Rush, same day Nairobi", add: 1500 },
];

function money(v: number): string { return "KSh " + Math.round(v).toLocaleString(); }
function chip(active: boolean): string {
  return "rounded-full border px-3 py-1.5 text-sm transition-colors " +
    (active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:text-primary");
}
function num(v: unknown, d = 0): number { const n = Number(v); return isFinite(n) ? n : d; }

export function PrintOrderPanel({ product, onStateChange }: PrintOrderPanelProps) {
  // ProductDetail may pass a trimmed product without pricing_config; fetch it when missing.
  const [fetchedCfg, setFetchedCfg] = useState<Pske | null>(null);
  useEffect(() => {
    if (!product || product.pricing_config) { setFetchedCfg(null); return; }
    let active = true;
    supabase.from("products").select("pricing_config").eq("id", product.id).maybeSingle()
      .then(({ data }) => {
        const pc = (data as { pricing_config?: Pske } | null)?.pricing_config;
        if (active && pc) setFetchedCfg(pc);
      });
    return () => { active = false; };
  }, [product]);

  const cfg: Pske = (product && product.pricing_config) || fetchedCfg || {};
  const calc = cfg.calculator && typeof cfg.calculator === "object" ? cfg.calculator : null;
  const sizeCalc = calc && (calc as SizeCalc).type === "size" ? (calc as SizeCalc) : null;
  const bookCalc = calc && (calc as BookCalc).type === "book" ? (calc as BookCalc) : null;
  const runs = cfg.print_runs && cfg.print_runs.enabled && (cfg.print_runs.groups || []).some(g => (g.tiers || []).length > 0)
    ? (cfg.print_runs.groups || []).filter(g => (g.tiers || []).length > 0) : null;
  const options: OptionGroup[] = (cfg.options || []).filter(o => o && (o.choices || []).length > 0);
  const unitPrice = product ? num(product.price) : 0;
  const mode: "size" | "book" | "tiered" | "flat" =
    sizeCalc ? "size" : bookCalc ? "book" : runs ? "tiered" : "flat";

  const { addItem } = useCart();

  // shared state
  const [selOpt, setSelOpt] = useState<Record<string, number>>({}); // option name -> choice index
  const [delivery, setDelivery] = useState(0);
  const [turnaround, setTurnaround] = useState(0);
  const [fileName, setFileName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // mode-specific state
  const [width, setWidth] = useState<number>(sizeCalc ? sizeCalc.min_width : 1);
  const [height, setHeight] = useState<number>(sizeCalc ? sizeCalc.min_height : 1);
  const [qty, setQty] = useState<number>(1);
  const [runIdx, setRunIdx] = useState(0);
  // book
  const [bookSize, setBookSize] = useState(0);
  const [colorMode, setColorMode] = useState<"color" | "bw">("color");
  const [pages, setPages] = useState(8);
  const [cover, setCover] = useState(0);
  const [binding, setBinding] = useState(0);

  useEffect(() => {
    if (sizeCalc) { setWidth(sizeCalc.min_width); setHeight(sizeCalc.min_height); }
  }, [sizeCalc]);

  const optionMod = useMemo(() => {
    let sum = 0;
    options.forEach(o => {
      const i = selOpt[o.name];
      const idx = i === undefined ? 0 : i;
      const c = o.choices[idx];
      if (c) sum += num(c.price_modifier);
    });
    return sum;
  }, [options, selOpt]);

  // ---- price per piece and subtotal by mode ----
  let perPiece = 0;
  let subtotal = 0;
  let qtyForCart = qty;

  if (mode === "size" && sizeCalc) {
    const area = Math.max(0, width) * Math.max(0, height);
    perPiece = area * num(sizeCalc.price_per_squnit) + optionMod;
    subtotal = perPiece * Math.max(1, qty);
  } else if (mode === "book" && bookCalc) {
    const s = bookCalc.sizes[bookSize] || bookCalc.sizes[0];
    const pagePrice = s ? (colorMode === "bw" ? num(s.bw_price) : num(s.color_price)) : 0;
    const cv = bookCalc.covers[cover];
    const bd = bookCalc.bindings[binding];
    perPiece = Math.max(1, pages) * pagePrice + (cv ? num(cv.price) : 0) + (bd ? num(bd.price) : 0) + num(bookCalc.base_price) + optionMod;
    let disc = 0;
    (bookCalc.qty_tiers || []).forEach(t => { if (qty >= t.min && qty <= t.max) disc = num(t.discount); });
    subtotal = perPiece * Math.max(1, qty) * (1 - disc / 100);
  } else if (mode === "tiered" && runs) {
    const group = runs[runIdx] || runs[0];
    const tiers = (group.tiers || []).slice().sort((a, b) => a.quantity - b.quantity);
    // exact tier match, else per-unit from the largest tier at or below qty
    let tierTotal = 0;
    const exact = tiers.find(t => t.quantity === qty);
    if (exact) { tierTotal = num(exact.price); }
    else {
      let base = tiers[0];
      for (const t of tiers) { if (qty >= t.quantity) base = t; }
      const per = num(base.price) / Math.max(1, base.quantity);
      tierTotal = per * Math.max(1, qty);
    }
    subtotal = tierTotal + optionMod * Math.max(1, qty);
    perPiece = subtotal / Math.max(1, qty);
  } else {
    // flat per item
    perPiece = unitPrice + optionMod;
    subtotal = perPiece * Math.max(1, qty);
  }

  const total = Math.round(subtotal + DELIVERY[delivery].price + TURNAROUNDS[turnaround].add);

  // default qty for tiered = first tier quantity
  useEffect(() => {
    if (mode === "tiered" && runs) {
      const t = (runs[runIdx]?.tiers || []).slice().sort((a, b) => a.quantity - b.quantity)[0];
      if (t) setQty(t.quantity);
    }
  }, [mode, runIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setFileName(f.name); setUploading(true);
    try {
      const clean = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = "orders/" + Date.now() + "-" + clean;
      const up = await supabase.storage.from("artwork").upload(path, f, { upsert: false });
      if (up.error) throw up.error;
      const pub = supabase.storage.from("artwork").getPublicUrl(path);
      setFileUrl((pub.data && pub.data.publicUrl) || "");
      toast.success("Artwork uploaded");
    } catch {
      setFileUrl(""); toast.message("We will collect your artwork on WhatsApp");
    } finally { setUploading(false); }
  };

  const specLines = useMemo(() => {
    const rows: string[] = [];
    if (mode === "size" && sizeCalc) rows.push("Size: " + width + " x " + height + " " + sizeCalc.unit + " (" + (width * height).toFixed(2) + " " + sizeCalc.unit + "2)");
    if (mode === "book" && bookCalc) {
      rows.push("Size: " + (bookCalc.sizes[bookSize]?.name || ""));
      rows.push("Colour: " + (colorMode === "bw" ? "Black & white" : "Full colour"));
      rows.push("Pages: " + pages);
      if (bookCalc.covers[cover]) rows.push("Cover: " + bookCalc.covers[cover].name);
      if (bookCalc.bindings[binding]) rows.push("Binding: " + bookCalc.bindings[binding].name);
    }
    if (mode === "tiered" && runs) rows.push(runs[runIdx].variation_label);
    options.forEach(o => { const c = o.choices[selOpt[o.name] ?? 0]; if (c) rows.push(o.name + ": " + c.label); });
    rows.push("Quantity: " + qty);
    return rows;
  }, [mode, sizeCalc, bookCalc, runs, options, selOpt, width, height, bookSize, colorMode, pages, cover, binding, runIdx, qty]);

  const addToCart = () => {
    if (!product) return;
    const attrs: Record<string, string> = {};
    specLines.forEach(l => { const i = l.indexOf(": "); if (i > 0) attrs[l.slice(0, i)] = l.slice(i + 2); });
    attrs["Delivery"] = DELIVERY[delivery].label;
    attrs["Turnaround"] = TURNAROUNDS[turnaround].label;
    addItem({
      id: product.id, sku: product.sku || undefined, name: product.name,
      price: total, quantity: 1,
      image: (product.images && product.images[0]) || undefined,
      variantAttributes: attrs,
    });
    toast.success("Added to cart, " + money(total));
  };

  useEffect(() => {
    onStateChange?.({ total, addToCart });
  }, [total]);

  const orderText = useMemo(() => {
    const rows = ["Hi Techify Printers, I would like to order:", "Product: " + (product ? product.name : "")];
    specLines.forEach(l => rows.push(l));
    rows.push("Delivery: " + DELIVERY[delivery].label);
    rows.push("Turnaround: " + TURNAROUNDS[turnaround].label);
    rows.push("Estimated total: " + money(total) + " (VAT 16% included)");
    if (fileUrl) rows.push("Artwork: " + fileUrl);
    else if (fileName) rows.push("Artwork: " + fileName + " (will attach)");
    return rows.join("\n");
  }, [product, specLines, delivery, turnaround, total, fileUrl, fileName]);

  const waHref = SUPPORT_WHATSAPP_URL + "?text=" + encodeURIComponent(orderText);

  if (!product) return null;

  const tiers = mode === "tiered" && runs ? (runs[runIdx].tiers || []).slice().sort((a, b) => a.quantity - b.quantity) : [];

  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="mb-1 text-lg font-bold sm:text-xl">Configure your print order</h2>
      <p className="mb-5 text-sm text-muted-foreground">Set your options for an instant price. Upload your artwork, then add to cart or order on WhatsApp. The final quote is confirmed when you place the order.</p>

      <div className="space-y-5">
        {/* SIZE: width + height */}
        {mode === "size" && sizeCalc ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label className="mb-2 block text-sm font-semibold">Width ({sizeCalc.unit}) {sizeCalc.min_width} to {sizeCalc.max_width}</Label>
              <Input type="number" step="0.01" min={sizeCalc.min_width} max={sizeCalc.max_width} value={width}
                onChange={e => setWidth(Math.min(sizeCalc.max_width, Math.max(sizeCalc.min_width, num(e.target.value, sizeCalc.min_width))))} />
            </div>
            <div>
              <Label className="mb-2 block text-sm font-semibold">Height ({sizeCalc.unit}) {sizeCalc.min_height} to {sizeCalc.max_height}</Label>
              <Input type="number" step="0.01" min={sizeCalc.min_height} max={sizeCalc.max_height} value={height}
                onChange={e => setHeight(Math.min(sizeCalc.max_height, Math.max(sizeCalc.min_height, num(e.target.value, sizeCalc.min_height))))} />
            </div>
            <div className="sm:col-span-2 text-sm text-muted-foreground">
              Area {(width * height).toFixed(2)} {sizeCalc.unit}2 at {money(num(sizeCalc.price_per_squnit))} per {sizeCalc.unit}2 = <span className="font-semibold text-foreground">{money(perPiece)}</span> each
            </div>
          </div>
        ) : null}

        {/* BOOK */}
        {mode === "book" && bookCalc ? (
          <div className="space-y-4">
            <div>
              <Label className="mb-2 block text-sm font-semibold">Paper &amp; size</Label>
              <div className="flex flex-wrap gap-2">
                {bookCalc.sizes.map((s, i) => (
                  <button key={s.name} type="button" onClick={() => setBookSize(i)} className={chip(bookSize === i)}>{s.name}</button>
                ))}
              </div>
            </div>
            <div>
              <Label className="mb-2 block text-sm font-semibold">Inside pages print</Label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setColorMode("color")} className={chip(colorMode === "color")}>Full colour</button>
                <button type="button" onClick={() => setColorMode("bw")} className={chip(colorMode === "bw")}>Black &amp; white</button>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="pages" className="text-sm font-semibold">Number of pages</Label>
              <Input id="pages" type="number" min={1} value={pages} onChange={e => setPages(Math.max(1, num(e.target.value, 1)))} className="w-28" />
            </div>
            <div>
              <Label className="mb-2 block text-sm font-semibold">Cover</Label>
              <div className="flex flex-wrap gap-2">
                {bookCalc.covers.map((c, i) => (
                  <button key={c.name} type="button" onClick={() => setCover(i)} className={chip(cover === i)}>{c.name} (+{money(num(c.price))})</button>
                ))}
              </div>
            </div>
            <div>
              <Label className="mb-2 block text-sm font-semibold">Binding</Label>
              <div className="flex flex-wrap gap-2">
                {bookCalc.bindings.map((b, i) => (
                  <button key={b.name} type="button" onClick={() => setBinding(i)} className={chip(binding === i)}>{b.name} (+{money(num(b.price))})</button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* TIERED: variation group + quantity tiers */}
        {mode === "tiered" && runs ? (
          <>
            {runs.length > 1 ? (
              <div>
                <Label className="mb-2 block text-sm font-semibold">{(runs[0].variation_label.split(":")[0] || "Option").trim()}</Label>
                <div className="flex flex-wrap gap-2">
                  {runs.map((g, i) => (
                    <button key={g.variation_label} type="button" onClick={() => setRunIdx(i)} className={chip(runIdx === i)}>
                      {(g.variation_label.split(":")[1] || g.variation_label).trim()}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <Label className="mb-2 block text-sm font-semibold">Quantity</Label>
              <div className="flex flex-wrap gap-2">
                {tiers.map(t => (
                  <button key={t.quantity} type="button" onClick={() => setQty(t.quantity)} className={chip(qty === t.quantity) + " flex-col items-start"}>
                    <span className="font-semibold">{t.quantity.toLocaleString()}</span>
                    <span className="text-xs opacity-80">{money(num(t.price) + optionMod * t.quantity)}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : null}

        {/* QUANTITY for size / book / flat */}
        {mode !== "tiered" ? (
          <div className="flex items-center gap-3">
            <Label htmlFor="qty" className="text-sm font-semibold">Quantity</Label>
            <Input id="qty" type="number" min={1} value={qty} onChange={e => setQty(Math.max(1, num(e.target.value, 1)))} className="w-28" />
          </div>
        ) : null}

        {/* OPTIONS (lamination, finishing, etc.) */}
        {options.map(o => (
          <div key={o.name}>
            <Label className="mb-2 block text-sm font-semibold">{o.name}</Label>
            <div className="flex flex-wrap gap-2">
              {o.choices.map((c, i) => (
                <button key={c.label} type="button" onClick={() => setSelOpt(p => ({ ...p, [o.name]: i }))}
                  className={chip((selOpt[o.name] ?? 0) === i)}>
                  {c.label}{num(c.price_modifier) > 0 ? " (+" + money(num(c.price_modifier)) + ")" : ""}
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* DELIVERY */}
        <div>
          <Label className="mb-2 block text-sm font-semibold">Delivery</Label>
          <div className="flex flex-wrap gap-2">
            {DELIVERY.map((d, i) => (
              <button key={d.label} type="button" onClick={() => setDelivery(i)} className={chip(delivery === i)}>{d.label}{d.price > 0 ? " (+" + money(d.price) + ")" : " (free)"}</button>
            ))}
          </div>
        </div>

        {/* TURNAROUND */}
        <div>
          <Label className="mb-2 block text-sm font-semibold">Turnaround</Label>
          <div className="flex flex-wrap gap-2">
            {TURNAROUNDS.map((tt, i) => (
              <button key={tt.label} type="button" onClick={() => setTurnaround(i)} className={chip(turnaround === i)}>{tt.label}{tt.add > 0 ? " (+" + money(tt.add) + ")" : ""}</button>
            ))}
          </div>
        </div>

        {/* ARTWORK */}
        <div>
          <Label className="mb-2 block text-sm font-semibold">Upload artwork</Label>
          <input ref={inputRef} type="file" accept=".pdf,.ai,.png,.jpg,.jpeg,.svg,.eps,.psd,.tiff" onChange={handleFile} className="hidden" />
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={() => inputRef.current && inputRef.current.click()} disabled={uploading}>{uploading ? "Uploading" : (fileName ? "Change file" : "Choose file")}</Button>
            {fileName ? <span className="truncate text-sm text-muted-foreground">{fileName}{fileUrl ? " uploaded" : ""}</span> : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Accepted: PDF, AI, PSD, JPG, PNG, TIFF. Supply print ready artwork at 300 DPI with bleed and CMYK colour. No file yet? Send it to us on WhatsApp.</p>
        </div>
      </div>

      <div className="mt-6 rounded-xl border bg-muted/40 p-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-xs text-muted-foreground">Estimated total</div>
            <div className="text-2xl font-bold">{money(total)}</div>
            <div className="text-xs text-muted-foreground">VAT 16% included</div>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            {money(subtotal)} print
            {DELIVERY[delivery].price > 0 ? ", " + money(DELIVERY[delivery].price) + " delivery" : ""}
            {TURNAROUNDS[turnaround].add > 0 ? ", " + money(TURNAROUNDS[turnaround].add) + " " + (turnaround === 1 ? "express" : "rush") : ""}
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Button type="button" onClick={addToCart} className="flex items-center justify-center gap-2 py-3 font-semibold">
            <ShoppingCart className="h-4 w-4" /> Add to cart
          </Button>
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#128C7E] px-4 py-3 font-semibold text-white transition-colors hover:bg-[#0e6f63]">Order on WhatsApp</a>
        </div>
      </div>
    </section>
  );
                                                  }
