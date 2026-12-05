import type { VercelRequest, VercelResponse } from "@vercel/node";
import { supabaseAdmin } from "../server/utils/supabase.js";

// Dynamic sitemap: every product, every category and the 47 county landing pages.
// Served at /products-sitemap.xml (see vercel.json) and listed in robots.txt.
const BASE_URL = "https://techify-printers.vercel.app";

const CATEGORY_SLUGS = ["business-cards", "flyers", "posters", "banners", "events-display", "branded-apparel", "t-shirts", "mugs-drinkware", "stickers-vehicle-branding", "signage", "stationery", "booklets-magazines", "packaging-labels", "photo-printing-framing", "promotional-items", "graphic-design", "digital-printing", "election-printing"];

const COUNTY_SLUGS = [
  "baringo", "bomet", "bungoma", "busia", "elgeyo-marakwet", "embu", "garissa", "homa-bay", "isiolo",
  "kajiado", "kakamega", "kericho", "kiambu", "kilifi", "kirinyaga", "kisii", "kisumu", "kitui", "kwale",
  "laikipia", "lamu", "machakos", "makueni", "mandera", "marsabit", "meru", "migori", "mombasa", "muranga",
  "nairobi", "nakuru", "nandi", "narok", "nyamira", "nyandarua", "nyeri", "samburu", "siaya", "taita-taveta",
  "tana-river", "tharaka-nithi", "trans-nzoia", "turkana", "uasin-gishu", "vihiga", "wajir", "west-pokot",
];

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

function url(loc: string, changefreq: string, priority: string, lastmod?: string | null, image?: string | null) {
  return [
    "<url>",
    `<loc>${escapeXml(loc)}</loc>`,
    lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : "",
    `<changefreq>${changefreq}</changefreq>`,
    `<priority>${priority}</priority>`,
    image ? `<image:image><image:loc>${escapeXml(image)}</image:loc></image:image>` : "",
    "</url>",
  ].join("");
}


const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Link previews for WhatsApp, Facebook, X, LinkedIn, Telegram and similar apps.
// These crawlers do not run JavaScript, so vercel.json sends them here for /products/:id
// and they get the product name, price and photo instead of the store logo.
async function productPreview(id: string, res: VercelResponse) {
  const pageUrl = `${BASE_URL}/products/${encodeURIComponent(id)}`;
  let title = "Techify Store Africa";
  let desc = "Laptops, printers and accessories in Kenya. Pay with M-Pesa, delivery countrywide.";
  let image = `${BASE_URL}/brand/techify-logo.png`;
  try {
    const { data } = await supabaseAdmin
      .from("products")
      .select("name, price, discount_price, images, description")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      const hasDeal = data.discount_price && Number(data.discount_price) < Number(data.price);
      const price = Number(hasDeal ? data.discount_price : data.price);
      title = `${data.name} | KSh ${price.toLocaleString("en-KE")}`;
      if (data.description) desc = String(data.description).replace(/\s+/g, " ").trim().slice(0, 200);
      const img = Array.isArray(data.images) ? data.images.find(Boolean) : null;
      if (img) image = String(img).startsWith("http") ? String(img) : `${BASE_URL}/${String(img).replace(/^\//, "")}`;
    }
  } catch (error) {
    console.error("product preview failed", error);
  }
  const t = esc(title);
  const d = esc(desc);
  const i = esc(image);
  const u = esc(pageUrl);
  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${t}</title>` +
    `<meta name="description" content="${d}"><link rel="canonical" href="${u}">` +
    `<meta property="og:type" content="product"><meta property="og:site_name" content="Techify Store Africa">` +
    `<meta property="og:title" content="${t}"><meta property="og:description" content="${d}">` +
    `<meta property="og:url" content="${u}"><meta property="og:image" content="${i}">` +
    `<meta property="og:image:secure_url" content="${i}"><meta property="og:image:alt" content="${t}">` +
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}">` +
    `<meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${i}">` +
    `</head><body><h1>${t}</h1><img src="${i}" alt="${t}"><p>${d}</p><p><a href="${u}">View on Techify Store Africa</a></p></body></html>`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=86400");
  return res.status(200).send(html);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const ogId = typeof req.query.og === "string" ? req.query.og : "";
  if (ogId) return productPreview(ogId, res);

  const today = new Date().toISOString();
  const entries: string[] = [];

  for (const slug of CATEGORY_SLUGS) entries.push(url(`${BASE_URL}/category/${slug}`, "daily", "0.9", today));
  for (const slug of COUNTY_SLUGS) entries.push(url(`${BASE_URL}/printing-in/${slug}`, "weekly", "0.7", today));

  try {
    const { data } = await supabaseAdmin
      .from("products")
      .select("id, updated_at, created_at, images, stock")
      .order("created_at", { ascending: false })
      .limit(5000);
    for (const product of data || []) {
      entries.push(
        url(
          `${BASE_URL}/products/${product.id}`,
          "weekly",
          "0.8",
          product.updated_at || product.created_at,
          Array.isArray(product.images) ? product.images[0] : null,
        ),
      );
    }
  } catch (error) {
    console.error("sitemap products failed", error);
  }

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    entries.join("") +
    "</urlset>";

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(xml);
}
