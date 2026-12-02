import { useMemo, useState, useRef, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { toast } from "sonner";

interface PrintOrderProduct {
  id: string;
  name: string;
  price: number;
}

interface PrintOrderPanelProps {
  product: PrintOrderProduct | null;
}

const SIZES = ["A6", "A5", "A4", "A3", "Custom"];
const MATERIALS = ["Standard", "Premium 300gsm", "Art Card 350gsm", "Sticker Vinyl", "Fabric"];
const FINISHES = ["None", "Matte lamination", "Gloss lamination", "Spot UV", "Gold foil"];
const TURNAROUNDS = [
  { label: "Standard, 3 days", add: 0 },
  { label: "Express, 2 days", add: 500 },
  { label: "Rush, same day Nairobi", add: 1500 },
];

function tierOff(q: number): number {
  if (q >= 1000) return 0.15;
  if (q >= 500) return 0.1;
  if (q >= 100) return 0.05;
  return 0;
}

function money(n: number): string {
  return "KSh " + Math.round(n).toLocaleString();
}

function chip(active: boolean): string {
  return "rounded-full border px-3 py-1.5 text-sm transition-colors " + (active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:text-primary");
}

export function PrintOrderPanel({ product }: PrintOrderPanelProps) {
  const [size, setSize] = useState(SIZES[1]);
  const [material, setMaterial] = useState(MATERIALS[0]);
  const [finish, setFinish] = useState(FINISHES[0]);
  const [turnaround, setTurnaround] = useState(0);
  const [qty, setQty] = useState(1);
  const [fileName, setFileName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const base = product ? product.price : 0;
  const off = tierOff(qty);
  const subtotal = base * Math.max(1, qty) * (1 - off);
  const total = subtotal + TURNAROUNDS[turnaround].add;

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

  const orderText = useMemo(() => {
    const rows = [
      "Hi Techify Printers, I would like to order:",
      "Product: " + (product ? product.name : ""),
      "Size: " + size,
      "Material: " + material,
      "Finish: " + finish,
      "Turnaround: " + TURNAROUNDS[turnaround].label,
      "Quantity: " + qty,
      "Estimated total: " + money(total),
    ];
    if (fileUrl) rows.push("Artwork: " + fileUrl);
    else if (fileName) rows.push("Artwork: " + fileName + " (will attach)");
    return rows.join("\n");
  }, [product, size, material, finish, turnaround, qty, total, fileUrl, fileName]);

  const waHref = SUPPORT_WHATSAPP_URL + "?text=" + encodeURIComponent(orderText);

  if (!product) return null;

  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="mb-1 text-lg font-bold sm:text-xl">Configure your print order</h2>
      <p className="mb-5 text-sm text-muted-foreground">
        Choose your options, upload your artwork and get an instant estimate. The final quote is confirmed when you place the order.
      </p>

      <div className="space-y-5">
        <div>
          <Label className="mb-2 block text-sm font-semibold">Size</Label>
          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <button key={s} type="button" onClick={() => setSize(s)} className={chip(size === s)}>{s}</button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block text-sm font-semibold">Material</Label>
          <div className="flex flex-wrap gap-2">
            {MATERIALS.map((m) => (
              <button key={m} type="button" onClick={() => setMaterial(m)} className={chip(material === m)}>{m}</button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block text-sm font-semibold">Finish</Label>
          <div className="flex flex-wrap gap-2">
            {FINISHES.map((f) => (
              <button key={f} type="button" onClick={() => setFinish(f)} className={chip(finish === f)}>{f}</button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-2 block text-sm font-semibold">Turnaround</Label>
          <div className="flex flex-wrap gap-2">
            {TURNAROUNDS.map((tt, i) => (
              <button key={tt.label} type="button" onClick={() => setTurnaround(i)} className={chip(turnaround === i)}>
                {tt.label}{tt.add > 0 ? " (+" + money(tt.add) + ")" : ""}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="pop-qty" className="mb-2 block text-sm font-semibold">Quantity</Label>
          <div className="flex items-center gap-3">
            <Input id="pop-qty" type="number" min={1} value={qty}
              onChange={(e) => setQty(Math.max(1, parseInt(e.target.value || "1", 10)))} className="w-32" />
            {off > 0 ? <span className="text-sm font-medium text-primary">{Math.round(off * 100)}% bulk discount</span> : null}
          </div>
        </div>

        <div>
          <Label className="mb-2 block text-sm font-semibold">Upload artwork</Label>
          <input ref={inputRef} type="file" accept=".pdf,.ai,.png,.jpg,.jpeg,.svg,.eps" onChange={handleFile} className="hidden" />
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={() => inputRef.current && inputRef.current.click()} disabled={uploading}>
              {uploading ? "Uploading" : (fileName ? "Change file" : "Choose file")}
            </Button>
            {fileName ? <span className="truncate text-sm text-muted-foreground">{fileName}{fileUrl ? " uploaded" : ""}</span> : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Accepted: PDF, AI, PNG, JPG, SVG. Supply print ready artwork at 300 DPI with bleed and CMYK colour. No file yet? Send it to us on WhatsApp.
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-xl border bg-muted/40 p-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-xs text-muted-foreground">Estimated total</div>
            <div className="text-2xl font-bold">{money(total)}</div>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            {money(base)} each, x{qty}{off > 0 ? ", less " + Math.round(off * 100) + "%" : ""}{TURNAROUNDS[turnaround].add > 0 ? ", plus " + money(TURNAROUNDS[turnaround].add) : ""}
          </div>
        </div>
        <a href={waHref} target="_blank" rel="noopener noreferrer"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#128C7E] px-4 py-3 font-semibold text-white transition-colors hover:bg-[#0e6f63]">
          Order on WhatsApp
        </a>
      </div>
    </section>
  );
}
