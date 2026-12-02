import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { toast } from "sonner";

interface PrintOrderProduct { id: string; name: string; price: number; }
interface PrintOrderPanelProps { product: PrintOrderProduct | null; }

type Group = { key: string; options: string[] };

function specGroups(nameRaw: string): Group[] {
  const n = (nameRaw || "").toLowerCase();
  const has = (re: RegExp) => re.test(n);
  if (has(/banner|roll ?up|teardrop|backdrop|flag|media wall|pvc|x ?banner|popup|snake/)) return [
    { key: "Banner type", options: ["Roll up", "X banner", "PVC banner", "Teardrop flag", "Backdrop", "Popup"] },
    { key: "Size", options: ["2x5 ft", "2.5x6 ft", "3x6 ft", "3x3 m", "Custom"] },
    { key: "Material", options: ["Standard 440gsm", "Premium 510gsm"] },
    { key: "Stand", options: ["Included", "Not needed"] },
  ];
  if (has(/business card|name card|visiting card/)) return [
    { key: "Paper", options: ["Matte 350gsm", "Gloss 350gsm", "Art card 400gsm", "Textured", "Kraft"] },
    { key: "Finish", options: ["None", "Matte lamination", "Gloss lamination", "Spot UV", "Gold foil"] },
    { key: "Sides", options: ["Single sided", "Double sided"] },
    { key: "Corners", options: ["Square", "Rounded"] },
  ];
  if (has(/flyer|leaflet|brochure/)) return [
    { key: "Size", options: ["A6", "A5", "A4", "DL"] },
    { key: "Paper", options: ["130gsm gloss", "170gsm gloss", "170gsm matte"] },
    { key: "Sides", options: ["Single sided", "Double sided"] },
    { key: "Fold", options: ["None", "Bi fold", "Tri fold"] },
  ];
  if (has(/poster/)) return [
    { key: "Size", options: ["A3", "A2", "A1", "A0"] },
    { key: "Paper", options: ["150gsm", "200gsm", "Photo"] },
    { key: "Lamination", options: ["None", "Matte", "Gloss"] },
  ];
  if (has(/reflector|jacket|\bvest\b|dust coat|overall|safety wear|hi.?vis/)) return [
    { key: "Pockets", options: ["With pockets", "Without pockets"] },
    { key: "Size", options: ["S", "M", "L", "XL", "XXL"] },
    { key: "Colour", options: ["Orange", "Lime yellow", "Navy", "Custom"] },
    { key: "Safety class", options: ["Class 2", "Class 3"] },
    { key: "Branding", options: ["Screen print", "Heat transfer", "Embroidery"] },
  ];
  if (has(/t.?shirt|polo|hoodie|jersey|apparel|cap|uniform/)) return [
    { key: "Garment", options: ["T-shirt", "Polo", "Hoodie", "Cap"] },
    { key: "Size", options: ["S", "M", "L", "XL", "XXL"] },
    { key: "Colour", options: ["White", "Black", "Navy", "Red", "Custom"] },
    { key: "Print method", options: ["DTF", "Screen print", "Embroidery"] },
    { key: "Placement", options: ["Front", "Back", "Front and back"] },
  ];
  if (has(/sticker|label|decal|vinyl|vehicle|wrap/)) return [
    { key: "Material", options: ["Gloss vinyl", "Matte vinyl", "Clear", "Paper", "Reflective"] },
    { key: "Cut", options: ["Kiss cut", "Die cut", "Sheet"] },
    { key: "Size", options: ["Small", "Medium", "Large", "Custom"] },
    { key: "Lamination", options: ["None", "Gloss", "Matte"] },
  ];
  if (has(/sign|signage|lightbox|plaque|3d/)) return [
    { key: "Sign type", options: ["Flat panel", "3D letters", "Lightbox", "Acrylic plaque", "Directional"] },
    { key: "Material", options: ["Acrylic", "Brass", "Aluminium composite", "PVC foam"] },
    { key: "Size", options: ["Small", "Medium", "Large", "Custom"] },
    { key: "Mounting", options: ["Wall", "Standoff", "Hanging"] },
  ];
  if (has(/mug|flask|bottle|drinkware|tumbler/)) return [
    { key: "Item", options: ["Mug", "Travel mug", "Flask", "Water bottle"] },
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
    { key: "Product", options: ["Photo print", "Canvas", "Framed photo", "Mounted"] },
    { key: "Size", options: ["A4", "A3", "A2", "Custom"] },
    { key: "Frame", options: ["None", "Black", "White", "Wood", "Metal"] },
    { key: "Finish", options: ["Gloss", "Matte"] },
  ];
  if (has(/packaging|\bbox\b|kraft|tote|pouch|bag/)) return [
    { key: "Item", options: ["Box", "Kraft bag", "Tote bag", "Pouch", "Product label"] },
    { key: "Material", options: ["Kraft", "Art card", "Corrugated", "Jute"] },
    { key: "Size", options: ["Small", "Medium", "Large", "Custom"] },
    { key: "Print", options: ["One colour", "Full colour"] },
  ];
  if (has(/letterhead|receipt|invoice|envelope|folder|certificate|calendar|diary|notebook|\bpen\b|lanyard|notepad|stationery|delivery note/)) return [
    { key: "Item", options: ["Letterheads", "Receipt books", "Invoice books", "Envelopes", "Folders", "Certificates"] },
    { key: "Paper", options: ["80gsm bond", "100gsm", "120gsm"] },
    { key: "Colour", options: ["Full colour", "Black only"] },
    { key: "Binding", options: ["None", "NCR carbonless", "Numbered"] },
  ];
  if (has(/election|campaign/)) return [
    { key: "Item", options: ["Posters", "T-shirts", "Caps", "Banners", "Flags", "Stickers"] },
    { key: "Finish", options: ["Standard", "Weatherproof"] },
  ];
  return [
    { key: "Size", options: ["A6", "A5", "A4", "A3", "Custom"] },
    { key: "Material", options: ["Standard", "Premium"] },
    { key: "Finish", options: ["None", "Matte lamination", "Gloss lamination"] },
  ];
}

const TURNAROUNDS = [
  { label: "Standard, 3 days", add: 0 },
  { label: "Express, 2 days", add: 500 },
  { label: "Rush, same day Nairobi", add: 1500 },
];

function tierOff(q: number): number { if (q >= 1000) return 0.15; if (q >= 500) return 0.1; if (q >= 100) return 0.05; return 0; }
function money(v: number): string { return "KSh " + Math.round(v).toLocaleString(); }
function chip(active: boolean): string { return "rounded-full border px-3 py-1.5 text-sm transition-colors " + (active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:text-primary"); }

export function PrintOrderPanel({ product }: PrintOrderPanelProps) {
  const groups = useMemo(() => specGroups(product ? product.name : ""), [product]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [turnaround, setTurnaround] = useState(0);
  const [qty, setQty] = useState(1);
  const [fileName, setFileName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (g: Group) => (selected[g.key] !== undefined ? selected[g.key] : g.options[0]);
  const base = product ? product.price : 0;
  const off = tierOff(qty);
  const total = base * Math.max(1, qty) * (1 - off) + TURNAROUNDS[turnaround].add;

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
    const rows = ["Hi Techify Printers, I would like to order:", "Product: " + (product ? product.name : "")];
    groups.forEach((g) => { rows.push(g.key + ": " + pick(g)); });
    rows.push("Turnaround: " + TURNAROUNDS[turnaround].label);
    rows.push("Quantity: " + qty);
    rows.push("Estimated total: " + money(total));
    if (fileUrl) rows.push("Artwork: " + fileUrl);
    else if (fileName) rows.push("Artwork: " + fileName + " (will attach)");
    return rows.join("\n");
  }, [product, groups, selected, turnaround, qty, total, fileUrl, fileName]);

  const waHref = SUPPORT_WHATSAPP_URL + "?text=" + encodeURIComponent(orderText);

  if (!product) return null;

  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="mb-1 text-lg font-bold sm:text-xl">Configure your print order</h2>
      <p className="mb-5 text-sm text-muted-foreground">Choose your options, upload your artwork and get an instant estimate. The final quote is confirmed when you place the order.</p>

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

        <div>
          <Label className="mb-2 block text-sm font-semibold">Turnaround</Label>
          <div className="flex flex-wrap gap-2">
            {TURNAROUNDS.map((tt, i) => (
              <button key={tt.label} type="button" onClick={() => setTurnaround(i)} className={chip(turnaround === i)}>{tt.label}{tt.add > 0 ? " (+" + money(tt.add) + ")" : ""}</button>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="pop-qty" className="mb-2 block text-sm font-semibold">Quantity</Label>
          <div className="flex items-center gap-3">
            <Input id="pop-qty" type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, parseInt(e.target.value || "1", 10)))} className="w-32" />
            {off > 0 ? <span className="text-sm font-medium text-primary">{Math.round(off * 100)}% bulk discount</span> : null}
          </div>
        </div>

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

      <div className="mt-6 rounded-xl border bg-muted/40 p-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-xs text-muted-foreground">Estimated total</div>
            <div className="text-2xl font-bold">{money(total)}</div>
          </div>
          <div className="text-right text-xs text-muted-foreground">{money(base)} each, x{qty}{off > 0 ? ", less " + Math.round(off * 100) + "%" : ""}{TURNAROUNDS[turnaround].add > 0 ? ", plus " + money(TURNAROUNDS[turnaround].add) : ""}</div>
        </div>
        <a href={waHref} target="_blank" rel="noopener noreferrer" className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#128C7E] px-4 py-3 font-semibold text-white transition-colors hover:bg-[#0e6f63]">Order on WhatsApp</a>
      </div>
    </section>
  );
}
