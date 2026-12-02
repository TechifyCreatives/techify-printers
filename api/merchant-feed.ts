import type { VercelRequest, VercelResponse } from "@vercel/node";
import { supabaseAdmin } from "../server/utils/supabase.js";

// Google Merchant Center (Google Shopping) product feed, RSS 2.0 format.
// Add https://www.techifystore.africa/merchant-feed.xml as a scheduled fetch feed in Merchant Center.
const BASE_URL = "https://www.techifystore.africa";

const GOOGLE_CATEGORY: Record<string, string> = {
  "refurbished laptops": "Electronics > Computers > Laptops",
  "new laptops": "Electronics > Computers > Laptops",
  "gaming laptops": "Electronics > Computers > Laptops",
  accessories: "Electronics > Electronics Accessories > Computer Components",
  "printers & scanners": "Electronics > Print, Copy, Scan & Fax",
};

function x(value: unknown) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const [{ data: categories }, { data: products }] = await Promise.all([
    supabaseAdmin.from("categories").select("id, name"),
    supabaseAdmin.from("products").select("*").limit(5000),
  ]);
  const categoryNames = new Map((categories || []).map((c: { id: string; name: string }) => [c.id, c.name]));

  const items = (products || [])
    .filter((p: any) => p.price && Array.isArray(p.images) && p.images.length)
    .map((p: any) => {
      const categoryName = String(categoryNames.get(p.category_id) || "").toLowerCase();
      const condition = String(p.condition || "").toLowerCase() === "refurbished" ? "refurbished" : "new";
      const price = Number(p.price);
      const sale = p.discount_price && Number(p.discount_price) < price ? Number(p.discount_price) : null;
      const description = String(p.description || p.name).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 4900);
      return [
        "<item>",
        `<g:id>${x(p.id)}</g:id>`,
        `<g:title>${x(String(p.name).slice(0, 150))}</g:title>`,
        `<g:description>${x(description)}</g:description>`,
        `<g:link>${BASE_URL}/products/${x(p.id)}</g:link>`,
        `<g:image_link>${x(p.images[0])}</g:image_link>`,
        ...p.images.slice(1, 10).map((img: string) => `<g:additional_image_link>${x(img)}</g:additional_image_link>`),
        `<g:availability>${(p.stock ?? 1) > 0 ? "in_stock" : "out_of_stock"}</g:availability>`,
        `<g:price>${price.toFixed(2)} KES</g:price>`,
        sale ? `<g:sale_price>${sale.toFixed(2)} KES</g:sale_price>` : "",
        `<g:condition>${condition}</g:condition>`,
        p.brand ? `<g:brand>${x(p.brand)}</g:brand>` : "<g:identifier_exists>no</g:identifier_exists>",
        GOOGLE_CATEGORY[categoryName] ? `<g:google_product_category>${x(GOOGLE_CATEGORY[categoryName])}</g:google_product_category>` : "",
        categoryName ? `<g:product_type>${x(categoryNames.get(p.category_id))}</g:product_type>` : "",
        "<g:shipping><g:country>KE</g:country><g:service>Standard</g:service><g:price>0 KES</g:price></g:shipping>",
        "</item>",
      ].join("");
    });

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>' +
    "<title>Techify Kenya</title>" +
    `<link>${BASE_URL}</link>` +
    "<description>Laptops, printers and computer accessories in Kenya</description>" +
    items.join("") +
    "</channel></rss>";

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
}
