import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";
import { ShoppingCart } from "lucide-react";

type Tier = { qty: number; unit_price: number; total: number };
type PricingConfig = {
  model?: "per_unit" | "per_item" | "quote";
  unit_label?: string;
  quantity_tiers?: Tier[];
  default_qty?: number;
  note?: string;
};
interface PrintOrderProduct {
  id: string;
  name: string;
  price: number;
  images?: string[] | null;
  sku?: string | null;
  pricing_config?: PricingConfig | null;
}
interface PrintOrderPanelProps {
  product: PrintOrderProduct | null;
}

type Group = { key: string; options: string[] };

function specGroups(nameRaw: string): Group[] {
  const n = (nameRaw || "").toLowerCase();
  const has = (re: RegExp) => re.test(n);
  if (has(/banner|roll ?up|teardrop|backdrop|flag|media wall|pvc|x ?banner|popup|snake/)) return [
    { key: "Size", options: ["2x5 ft", "2.5x6 ft", "3x6 ft", "3x3 m", "Custom"] },
    { key: "Material", options: ["Standard 440gsm", "Premium 510gsm"] },
    { key: "Finishing", options: ["Eyelets", "Pole pocket", "Hemming only"] },
  ];
  if (has(/business card|name card|visiting card|spot uv/)) return [
    { key: "Paper", options: ["Matte 350gsm", "Gloss 350gsm", "Art card 400gsm", "Textured", "Kraft"] },
    { key: "Finish", options: ["None", "Matte lamination", "Gloss lamination", "Spot UV", "Gold foil"] },
    { key: "Sides", options: ["Single sided", "Double sided"] },
    { key: "Corners", options: ["Square", "Rounded"] },
  ];
  if (has(/flyer|leaflet|brochure/)) return [
    { key: "Size", options: ["A6", "DL", "A5", "A4"] },
    { key: "Paper", options: ["130gsm gloss", "170gsm gloss", "170gsm matte", "300gsm"] },
    { key: "Sides", options: ["Single sided", "Double sided"] },
    { key: "Fold", options: ["None", "Bi fold", "Tri fold"] },
  ];
  if (has(/poster|blueprint/)) return [
    { key: "Size", options: ["A3", "A2", "A1", "A0"] },
    { key: "Paper", options: ["150gsm", "200gsm", "Photo"] },
    { key: "Lamination", options: ["None", "Matte", "Gloss"] },
  ];
  if (has(/reflector|jacket|\bvest\b|dust coat|overall|safety wear|hi.?vis/)) return [
    { key: "Size", options: ["S", "M", "L", "XL", "XXL"] },
    { key: "Colour", options: ["Orange", "Lime yellow", "Navy", "Custom"] },
    { key: "Branding", options: ["Screen print", "Heat transfer", "Embroidery"] },
  ];
  if (has(/t.?shirt|polo|hoodie|jersey|apparel|cap|uniform|apron/)) return [
    { key: "Size", options: ["S", "M", "L", "XL", "XXL"] },
    { key: "Colour", options: ["White", "Black", "Navy", "Red", "Custom"] },
    { key: "Print method", options: ["DTF print", "Screen print", "Embroidery"] },
    { key: "Placement", options: ["Front", "Back", "Front and back"] },
  ];
  if (has(/sticker|label|decal|vinyl|vehicle|wrap|magnet/)) return [
    { key: "Material", options: ["Gloss vinyl", "Matte vinyl", "Clear", "Paper", "Reflective"] },
    { key: "Cut", options: ["Kiss cut", "Die cut", "Sheet"] },
    { key: "Size", options: ["Small", "Medium", "Large", "Custom"] },
    { key: "Lamination", options: ["None", "Gloss", "Matte"] },
  ];
  if (has(/sign|signage|lightbox|plaque|3d|door plate/)) return [
    { key: "Material", options: ["Acrylic", "Brass", "Aluminium composite", "PVC foam"] },
    { key: "Size", options: ["Small", "Medium", "Large", "Custom"] },
    { key: "Mounting", options: ["Wall", "Standoff", "Hanging"] },
  ];
  if (has(/mug|flask|bottle|drinkware|tumbler/)) return [
    { key: "Colour", options: ["White", "Black", "Magic", "Custom"] },
    { key: "Print", options: ["One side", "Full wrap"] },
  ];
  if (has(/booklet|magazine|\bbook\b|menu|program|profile|catalog/)) return [
    { key: "Size", options: ["A5", "A4", "Square"] },
    { key: "Pages", options: ["8", "16", "24", "32", "Custom"] },
    { key: "Paper", options: ["130gsm gloss", "170gsm gloss", "Matte"] },
    { key: "Binding", options: ["Saddle stitch", "Perfect bound", "Spiral"] },
  ];
  if (has(/photo|frame|canvas|mounted/)) return [
    { key: "Size", options: ["A4", "A3", "A2", "Custom"] },
    { key: "Frame", options: ["None", "Black", "White", "Wood", "Metal"] },
    { key: "Finish", options: ["Gloss", "Matte"] },
  ];
  if (has(/packaging|\bbox\b|kraft|tote|pouch|bag|jute|drawstring/)) return [
    { key: "Material", options: ["Kraft", "Art card", "Corrugated", "Jute"] },
    { key: "Size", options: ["Small", "Medium", "Large", "Custom"] },
    { key: "Print", options: ["One colour", "Full colour"] },
  ];
  if (has(/letterhead|receipt|invoice|envelope|folder|certificate|calendar|diary|journal|notebook|\bpen\b|lanyard|notepad|stationery|wedding|baby|tent|nametag/)) return [
    { key: "Paper", options: ["80gsm bond", "100gsm", "120gsm", "Conqueror"] },
    { key: "Colour", options: ["Full colour", "Black only"] },
    { key: "Finishing", options: ["None", "NCR carbonless", "Numbered"] },
  ];
  return [
    { key: "Size", options: ["A6", "A5", "A4", "A3", "Custom"] },
    { key: "Material", options: ["Standard", "Premium"] },
    { key: "Finish", options: ["None", "Matte lamination", "Gloss lamination"] },
  ];
}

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
function chip(active: boolean): string { return "rounded-full border px-3 py-1.5 text-sm transition-colors " + (active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:text-primary"); }

// Unit price for a quantity, using the tier brackets (largest qty <= wanted).
function unitPriceFor(tiers: Tier[], qty: number): number {
  if (!tiers.length) return 0;
  let up = tiers[0].unit_price;
  for (const t of tiers) { if (qty >= t.qty) up = t.unit_price; }
  return up;
}

export function PrintOrderPanel({ product }: PrintOrderPanelProps) {
  const groups = useMemo(() => specGroups(product ? product.name : ""), [product]);
  // The product prop may not carry pricing_config (the page builds a trimmed
  // object), so fetch it by id when it is missing.
  const [fetchedCfg, setFetchedCfg] = useState<PricingConfig | null>(null);
  useEffect(() => {
    if (!product || product.pricing_config) {
      setFetchedCfg(null);
      return;
    }
    let active = true;
    supabase
      .from("products")
      .select("pricing_config")
      .eq("id", product.id)
      .maybeSingle()
      .then(({ data }) => {
        const pc = (data as { pricing_config?: PricingConfig } | null)?.pricing_config;
        if (active && pc) setFetchedCfg(pc);
      });
    return () => {
      active = false;
    };
  }, [product]);
  const cfg: PricingConfig = (product && product.pricing_config) || fetchedCfg || {};
  const tiers: Tier[] = Array.isArray(cfg.quantity_tiers) ? cfg.quantity_tiers : [];
  const unitLabel = cfg.unit_label || "pieces";
  const isQuote = cfg.model === "quote" || tiers.length === 0;

  const { addItem } = useCart();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [delivery, setDelivery] = useState(0);
  const [turnaround, setTurnaround] = useState(0);
  const [qty, setQty] = useState<number>(cfg.default_qty || (tiers[0] ? tiers[0].qty : 1));
  const [fileName, setFileName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (g: Group) => (selected[g.key] !== undefined ? selected[g.key] : g.options[0]);

  const printCost = isQuote ? 0 : Math.round(unitPriceFor(tiers, Math.max(1, qty)) * Math.max(1, qty));
  const total = printCost + DELIVERY[delivery].price + TURNAROUNDS[turnaround].add;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setFileName(f.name);
    setUploading(true);
    try {
      const clean = f.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = "orders/" + Date.now() + "-" + clean;
      const up = await supabase.storage.from("artwork").upload(path, f, { upsert: false });
      if (up.error) throw up.error;
      const pub = supabase.storage.from("artwork").getPublicUrl(path);
      setFileUrl((pub.data && pub.data.publicUrl) || "");
      toast.success("Artwork uploaded");
    } catch (err) {
      setFileUrl("");
      toast.message("We will collect your artwork on WhatsApp");
    } finally {
      setUploading(false);
    }
  };

  const configSummary = useMemo(() => {
    const parts = groups.map((g) => pick(g));
    parts.push(qty + " " + unitLabel);
    return parts.join(", ");
  }, [groups, selected, qty, unitLabel]);

  const addToCart = () => {
    if (!product || isQuote) return;
    const attrs: Record<string, string> = {};
    groups.forEach((g) => { attrs[g.key] = pick(g); });
    attrs["Quantity"] = qty + " " + unitLabel;
    attrs["Delivery"] = DELIVERY[delivery].label;
    attrs["Turnaround"] = TURNAROUNDS[turnaround].label;
    addItem({
      id: product.id,
      sku: product.sku || undefined,
      name: product.name,
      price: total,
      quantity: 1,
      image: (product.images && product.images[0]) || undefined,
      variantAttributes: attrs,
    });
    toast.success("Added to cart, " + money(total));
  };

  const orderText = useMemo(() => {
    const rows = ["Hi Techify Printers, I would like to order:", "Product: " + (product ? product.name : "")];
    groups.forEach((g) => { rows.push(g.key + ": " + pick(g)); });
    rows.push("Quantity: " + qty + " " + unitLabel);
    rows.push("Delivery: " + DELIVERY[delivery].label);
    rows.push("Turnaround: " + TURNAROUNDS[turnaround].label);
    rows.push("Estimated total: " + money(total));
    if (fileUrl) rows.push("Artwork: " + fileUrl);
    else if (fileName) rows.push("Artwork: " + fileName + " (will attach)");
    return rows.join("\n");
  }, [product, groups, selected, qty, unitLabel, delivery, turnaround, total, fileUrl, fileName]);

  const waHref = SUPPORT_WHATSAPP_URL + "?text=" + encodeURIComponent(orderText);

  if (!product) return null;

  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="mb-1 text-lg font-bold sm:text-xl">Configure your print order</h2>
      <p className="mb-5 text-sm text-muted-foreground">Choose your options and quantity for an instant price. Upload your artwork, then add to cart or order on WhatsApp. The final quote is confirmed when you place the order.</p>

      <div className="space-y-5">
        {groups.map((g) => (
          <div key={g.key}>
            <Label className="mb-2 block text-sm font-semibold">{g.key}</Label>
            <div className="flex flex-wrap gap-2">
              {g.options.map((opt) => (
                <button key={opt} type="button" onClick={() => setSelected((p) => ({ ...p, [g.key]: opt }))} className={chip(pick(g) === opt)}>{opt}</button>
              ))}
            </div>
          </div>
        ))}

        {!isQuote && tiers.length > 0 ? (
          <div>
            <Label className="mb-2 block text-sm font-semibold">Quantity ({unitLabel})</Label>
            <div className="flex flex-wrap gap-2">
              {tiers.map((t) => (
                <button key={t.qty} type="button" onClick={() => setQty(t.qty)} className={chip(qty === t.qty) + " flex-col items-start"}>
                  <span className="font-semibold">{t.qty.toLocaleString()}</span>
                  <span className="text-xs opacity-80">{money(t.total)}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Label htmlFor="pop-qty" className="text-sm text-muted-foreground">Or enter a quantity</Label>
              <Input id="pop-qty" type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, parseInt(e.target.value || "1", 10)))} className="w-32" />
            </div>
          </div>
        ) : null}

        {!isQuote ? (
          <div>
            <Label className="mb-2 block text-sm font-semibold">Delivery</Label>
            <div className="flex flex-wrap gap-2">
              {DELIVERY.map((d, i) => (
                <button key={d.label} type="button" onClick={() => setDelivery(i)} className={chip(delivery === i)}>{d.label}{d.price > 0 ? " (+" + money(d.price) + ")" : " (free)"}</button>
              ))}
            </div>
          </div>
        ) : null}

        {!isQuote ? (
          <div>
            <Label className="mb-2 block text-sm font-semibold">Turnaround</Label>
            <div className="flex flex-wrap gap-2">
              {TURNAROUNDS.map((tt, i) => (
                <button key={tt.label} type="button" onClick={() => setTurnaround(i)} className={chip(turnaround === i)}>{tt.label}{tt.add > 0 ? " (+" + money(tt.add) + ")" : ""}</button>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <Label className="mb-2 block text-sm font-semibold">Upload artwork</Label>
          <input ref={inputRef} type="file" accept=".pdf,.ai,.png,.jpg,.jpeg,.svg,.eps" onChange={handleFile} className="hidden" />
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={() => inputRef.current && inputRef.current.click()} disabled={uploading}>{uploading ? "Uploading" : (fileName ? "Change file" : "Choose file")}</Button>
            {fileName ? <span className="truncate text-sm text-muted-foreground">{fileName}{fileUrl ? " uploaded" : ""}</span> : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Accepted: PDF, AI, PNG, JPG, SVG. Supply print ready artwork at 300 DPI with bleed and CMYK colour. No file yet? Send it to us on WhatsApp.</p>
        </div>
      </div>

      {isQuote ? (
        <div className="mt-6 rounded-xl border bg-muted/40 p-4">
          <div className="text-sm text-muted-foreground">{cfg.note || "This product is priced on request. Share your specification for a quote."}</div>
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#128C7E] px-4 py-3 font-semibold text-white transition-colors hover:bg-[#0e6f63]">Request a quote on WhatsApp</a>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border bg-muted/40 p-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs text-muted-foreground">Estimated total</div>
              <div className="text-2xl font-bold">{money(total)}</div>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              {money(printCost)} print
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
      )}
    </section>
  );
}
