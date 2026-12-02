import { supabase } from "@/integrations/supabase/client";
import { normalizeCatalogValue, resolveCategory } from "@/lib/catalog";

/**
 * Smart product search.
 *
 * Runs in the browser over the store catalogue (Laptops, Printers & Scanners,
 * Accessories). It understands typos ("lenvo" -> lenovo), synonyms ("charger"
 * -> adapter, "notebook" -> laptop), spec shorthand ("8gb", "i5", "512 ssd"),
 * brand and category words, and ranks the best matches first. When nothing
 * matches every word it falls back to the closest partial matches and offers
 * a "Did you mean" correction.
 */

export type SearchableProduct = {
  brand: string | null;
  category_id: string | null;
  categoryName?: string | null;
  color?: string | null;
  condition?: string | null;
  created_at?: string;
  description?: string | null;
  discount_price: number | null;
  featured?: boolean | null;
  id: string;
  images: string[] | null;
  key_features?: string[] | null;
  model_name?: string | null;
  name: string;
  price: number;
  sku?: string | null;
  stock: number;
  tags?: string[] | null;
  updated_at?: string;
};

export type SearchResult<T extends SearchableProduct = SearchableProduct> = {
  /** Corrected query when the original had typos, e.g. "lenvo" -> "lenovo". */
  didYouMean: string | null;
  /** True when every word in the query was matched by the returned products. */
  exact: boolean;
  products: T[];
};

const SYNONYMS: Record<string, string[]> = {
  laptop: ["laptops", "notebook", "notebooks", "ultrabook", "computer", "pc"],
  notebook: ["laptop"],
  computer: ["laptop", "pc"],
  pc: ["laptop", "computer"],
  macbook: ["apple", "mac"],
  mac: ["apple", "macbook"],
  apple: ["iphone", "macbook", "mac"],
  iphone: ["apple"],
  hp: ["hewlett", "packard"],
  hewlett: ["hp"],
  charger: ["adapter", "adaptor", "power", "charging"],
  chargers: ["charger", "adapter"],
  adapter: ["charger", "adaptor"],
  adaptor: ["adapter", "charger"],
  printer: ["printers", "print", "inkjet", "laser", "laserjet", "deskjet", "officejet", "ecotank"],
  printers: ["printer"],
  scanner: ["scanners", "scan", "scanjet"],
  scanners: ["scanner"],
  mouse: ["mice"],
  mice: ["mouse"],
  keyboard: ["keyboards"],
  headphones: ["headphone", "headset", "earphones", "earbuds"],
  earphones: ["headphones", "earbuds"],
  earbuds: ["earphones", "headphones"],
  bag: ["backpack", "sleeve", "case"],
  backpack: ["bag"],
  ssd: ["storage", "nvme", "m2"],
  hdd: ["storage", "hard", "disk"],
  ram: ["memory", "ddr4", "ddr5"],
  memory: ["ram"],
  cable: ["cables", "cord", "usb"],
  usb: ["usb-c", "type-c", "typec"],
  typec: ["usb-c", "type-c", "usb"],
  ink: ["cartridge", "toner"],
  toner: ["ink", "cartridge"],
  cartridge: ["ink", "toner"],
  refurbished: ["refurb", "used", "ex-uk", "exuk"],
  used: ["refurbished"],
};

/** Words that carry no product meaning on their own. */
const STOP_WORDS = new Set([
  "a", "an", "the", "for", "with", "and", "or", "of", "in", "on", "to", "buy",
  "price", "prices", "kenya", "nairobi", "shop", "online", "cheap", "affordable",
  "best", "latest", "original", "genuine", "me", "my", "i", "want", "need",
  "looking", "show", "ksh", "kes", "sale",
]);

/** Descriptive words that should not, on their own, make a product match. */
const GENERIC_WORDS = new Set([
  "pro", "max", "plus", "mini", "slim", "ultra", "lite", "air", "series", "edition",
  "new", "model", "version", "gen", "inch", "white", "black", "silver",
]);

/** Words that help ranking but are optional, e.g. "8gb ram" should match "8GB". */
const SOFT_WORDS = new Set(["ram", "memory", "storage", "laptop", "laptops", "printer", "printers"]);

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[″”"]/g, " inch ")
    .replace(/(\d)\s*(gb|tb|mb|w|hz|mah|inch|in)\b/g, "$1$2")
    .replace(/\bcore\s+(i[3579])\b/g, "$1")
    .replace(/\b(\d+)(st|nd|rd|th)\s+gen(eration)?\b/g, "$1gen")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9.+-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string) {
  return normalizeText(value)
    .split(" ")
    .map((token) => token.replace(/^[.+-]+|[.+-]+$/g, ""))
    .filter(Boolean);
}

/** Damerau-Levenshtein distance with an early exit once it passes `max`. */
function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i++) d[i][0] = i;
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    let rowMin = Infinity;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
      rowMin = Math.min(rowMin, d[i][j]);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

function allowedTypos(token: string) {
  if (/\d/.test(token)) return 0; // never fuzz specs like 8gb or i5
  if (token.length <= 3) return 0;
  if (token.length <= 6) return 1;
  return 2;
}

type IndexedProduct<T> = {
  fields: { tokens: string[]; text: string; weight: number }[];
  product: T;
};

function buildIndex<T extends SearchableProduct>(products: T[]) {
  const vocabulary = new Set<string>();
  const indexed: IndexedProduct<T>[] = products.map((product) => {
    const category = resolveCategory(product.categoryName);
    const rawFields: [string, number][] = [
      [product.brand || "", 5],
      [product.name, 4],
      [product.model_name || "", 4],
      [product.sku || "", 3],
      [[product.categoryName || "", category?.name || "", ...(category?.aliases || [])].join(" "), 3],
      [(product.tags || []).join(" "), 2],
      [product.color || "", 1],
      [product.condition || "new", 1],
      [(product.key_features || []).join(" "), 1],
      [(product.description || "").slice(0, 600), 0.5],
    ];
    const fields = rawFields
      .filter(([text]) => text.trim())
      .map(([text, weight]) => {
        const tokens = tokenize(text);
        if (weight >= 2) tokens.forEach((token) => vocabulary.add(token));
        return { text: normalizeText(text), tokens, weight };
      });
    return { fields, product };
  });
  return { indexed, vocabulary };
}

type TokenMatch = { score: number; matched: boolean };

function matchToken<T>(item: IndexedProduct<T>, queryToken: string): TokenMatch {
  const variants = [queryToken, ...(SYNONYMS[queryToken] || [])];
  const typos = allowedTypos(queryToken);
  let best = 0;

  for (const field of item.fields) {
    for (const variant of variants) {
      const synonymPenalty = variant === queryToken ? 1 : 0.7;
      for (const token of field.tokens) {
        let score = 0;
        if (token === variant) score = 1;
        else if (variant.length >= 2 && token.startsWith(variant)) score = 0.85;
        else if (variant.length >= 4 && token.includes(variant)) score = 0.6;
        else if (typos > 0 && variant === queryToken) {
          const distance = editDistance(variant, token, typos);
          if (distance <= typos) score = distance === 1 ? 0.7 : 0.5;
        }
        if (score > 0) best = Math.max(best, score * synonymPenalty * field.weight);
      }
      // multi-word phrases inside the field text, e.g. "usb-c"
      if (variant.includes("-") && field.text.includes(variant)) {
        best = Math.max(best, synonymPenalty * field.weight);
      }
    }
  }

  return { matched: best > 0, score: best };
}

function correctQuery(tokens: string[], vocabulary: Set<string>) {
  let changed = false;
  const corrected = tokens.map((token) => {
    if (vocabulary.has(token) || SYNONYMS[token] || STOP_WORDS.has(token)) return token;
    const typos = Math.max(allowedTypos(token), token.length > 3 && !/\d/.test(token) ? 1 : 0);
    if (!typos) return token;
    let bestWord = token;
    let bestDistance = typos + 1;
    vocabulary.forEach((word) => {
      if (Math.abs(word.length - token.length) > typos) return;
      const distance = editDistance(token, word, typos);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestWord = word;
      }
    });
    if (bestWord !== token) changed = true;
    return bestWord;
  });
  return changed ? corrected.join(" ") : null;
}

export function searchProducts<T extends SearchableProduct>(
  products: T[],
  query: string,
): SearchResult<T> {
  const allTokens = tokenize(query);
  const tokens = allTokens.filter((token) => !STOP_WORDS.has(token));
  const queryTokens = tokens.length ? tokens : allTokens;

  if (!queryTokens.length) {
    return { didYouMean: null, exact: true, products };
  }

  const { indexed, vocabulary } = buildIndex(products);
  const allGeneric = queryTokens.every((token) => GENERIC_WORDS.has(token));
  const phrase = normalizeText(query);

  const scored = indexed.map((item) => {
    const matches = queryTokens.map((token) => matchToken(item, token));
    const matchedCount = matches.filter(
      (match, index) => match.matched || (SOFT_WORDS.has(queryTokens[index]) && queryTokens.length > 1),
    ).length;
    const meaningfulMatched = matches.some(
      (match, index) =>
        match.matched && (allGeneric || (match.score >= 2 && !GENERIC_WORDS.has(queryTokens[index]))),
    );
    let score = matches.reduce((sum, match) => sum + match.score, 0);
    const nameText = item.fields.find((field) => field.weight === 4)?.text || "";
    if (phrase.length > 3 && nameText.includes(phrase)) score += 6;
    if (item.product.stock > 0) score += 0.5;
    if (item.product.featured) score += 0.25;
    return { item, matchedCount, meaningfulMatched, score };
  });

  const exactMatches = scored
    .filter((entry) => entry.matchedCount === queryTokens.length && entry.meaningfulMatched)
    .sort((left, right) => right.score - left.score);

  const didYouMean = correctQuery(queryTokens, vocabulary);

  if (exactMatches.length) {
    return {
      didYouMean: exactMatches.length < 3 ? didYouMean : null,
      exact: true,
      products: exactMatches.map((entry) => entry.item.product),
    };
  }

  // Nothing matched every word: return the closest partial matches.
  const minimumMatched = Math.max(1, Math.ceil(queryTokens.length / 2));
  const partial = scored
    .filter((entry) => entry.matchedCount >= minimumMatched && entry.meaningfulMatched && entry.score >= 2)
    .sort((left, right) => right.matchedCount - left.matchedCount || right.score - left.score)
    .slice(0, 24)
    .map((entry) => entry.item.product);

  return { didYouMean, exact: false, products: partial };
}

// ---------------------------------------------------------------------------
// Catalogue loader (store categories only), cached for a few minutes.
// ---------------------------------------------------------------------------

const CATALOG_TTL_MS = 3 * 60 * 1000;
let catalogCache: { at: number; products: SearchableProduct[] } | null = null;
let catalogPromise: Promise<SearchableProduct[]> | null = null;

export async function loadStoreCatalog(force = false): Promise<SearchableProduct[]> {
  if (!force && catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) {
    return catalogCache.products;
  }
  if (!force && catalogPromise) return catalogPromise;

  catalogPromise = (async () => {
    const { data: categoryRows } = await supabase.from("categories").select("id, name");
    const storeCategories = (categoryRows || []).filter((category) =>
      Boolean(resolveCategory(category.name)),
    );
    const categoryNames = new Map(storeCategories.map((category) => [category.id, category.name]));

    if (!storeCategories.length) {
      catalogCache = { at: Date.now(), products: [] };
      return [];
    }

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .in("category_id", storeCategories.map((category) => category.id))
      .order("created_at", { ascending: false });

    if (error) throw error;

    const products = ((data || []) as unknown as SearchableProduct[]).map((product) => ({
      ...product,
      categoryName: product.category_id ? categoryNames.get(product.category_id) || null : null,
    }));
    catalogCache = { at: Date.now(), products };
    return products;
  })();

  try {
    return await catalogPromise;
  } finally {
    catalogPromise = null;
  }
}

export function invalidateStoreCatalog() {
  catalogCache = null;
}

export function normalizeSearchTerm(value: string) {
  return normalizeCatalogValue(value).slice(0, 200);
}
