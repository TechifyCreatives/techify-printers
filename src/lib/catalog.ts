export type ProductCondition = "new" | "refurbished";

export type CategoryDefinition = {
  description: string;
  fallbackIcon: string;
  name: string;
  aliases: string[];
  slug: string;
};

export type NavigationMenuShortcutDefinition =
  | {
      label: string;
      note?: string;
      type: "category";
      value: string;
    }
  | {
      label: string;
      note?: string;
      type: "group-search";
      value: string;
    };

export type NavigationMenuGroupDefinition = {
  aliases: string[];
  categorySlugs: string[];
  description: string;
  id: string;
  name: string;
  shortcuts?: NavigationMenuShortcutDefinition[];
};

export const MAIN_NAV_CATEGORIES: CategoryDefinition[] = [
  {
    name: "Business Cards",
    slug: "business-cards",
    aliases: ["business card", "name cards", "visiting cards"],
    description: "Premium business cards with matte, gloss, spot UV and foil finishes.",
    fallbackIcon: "📇",
  },
  {
    name: "Flyers",
    slug: "flyers",
    aliases: ["flyer", "leaflets", "leaflet"],
    description: "Full colour flyers and leaflets, A6 to A4.",
    fallbackIcon: "📄",
  },
  {
    name: "Posters",
    slug: "posters",
    aliases: ["poster", "wall posters"],
    description: "Posters from A3 to A0 for events and campaigns.",
    fallbackIcon: "🖼️",
  },
  {
    name: "Banners",
    slug: "banners",
    aliases: ["banner", "roll up banner", "pvc banner", "teardrop"],
    description: "PVC, roll up, X and teardrop banners.",
    fallbackIcon: "🎌",
  },
  {
    name: "Events Display",
    slug: "events-display",
    aliases: ["event display", "backdrop", "media wall", "flags"],
    description: "Backdrops, flags, selfie frames and event branding.",
    fallbackIcon: "🎪",
  },
  {
    name: "Branded Apparel",
    slug: "branded-apparel",
    aliases: ["apparel", "uniforms", "polo shirts", "hoodies", "reflectors"],
    description: "Polos, hoodies, reflector jackets, aprons and caps.",
    fallbackIcon: "🧥",
  },
  {
    name: "T-Shirts",
    slug: "t-shirts",
    aliases: ["tshirt", "t shirt", "tee", "jerseys", "custom t-shirts"],
    description: "Custom t shirts and jerseys, DTF and screen print.",
    fallbackIcon: "👕",
  },
  {
    name: "Mugs & Drinkware",
    slug: "mugs-drinkware",
    aliases: ["mug", "mugs", "drinkware", "water bottles", "flask"],
    description: "Printed mugs, flasks and water bottles.",
    fallbackIcon: "☕",
  },
  {
    name: "Stickers & Vehicle Branding",
    slug: "stickers-vehicle-branding",
    aliases: ["stickers", "sticker", "vehicle branding", "car branding", "decals", "vinyl"],
    description: "Vinyl stickers, labels, car decals and vehicle wraps.",
    fallbackIcon: "🏷️",
  },
  {
    name: "Signage",
    slug: "signage",
    aliases: ["signs", "sign boards", "3d signs", "illuminated signs"],
    description: "Sign boards, 3D and illuminated signs and plaques.",
    fallbackIcon: "🪧",
  },
  {
    name: "Stationery",
    slug: "stationery",
    aliases: ["letterheads", "receipt books", "envelopes", "company stationery", "calendars"],
    description: "Letterheads, receipt books, envelopes, folders and calendars.",
    fallbackIcon: "📝",
  },
  {
    name: "Booklets & Magazines",
    slug: "booklets-magazines",
    aliases: ["booklet", "magazine", "company profile", "books", "menus", "programs"],
    description: "Company profiles, booklets, books, menus and programs.",
    fallbackIcon: "📚",
  },
  {
    name: "Packaging & Labels",
    slug: "packaging-labels",
    aliases: ["packaging", "boxes", "kraft bags", "tote bags", "product labels"],
    description: "Branded boxes, kraft and jute bags and product labels.",
    fallbackIcon: "📦",
  },
  {
    name: "Photo Printing & Framing",
    slug: "photo-printing-framing",
    aliases: ["photo printing", "photo framing", "canvas", "mounted photos"],
    description: "Photo prints, framing, canvas and mounting.",
    fallbackIcon: "🖼️",
  },
  {
    name: "Promotional Items",
    slug: "promotional-items",
    aliases: ["promo", "corporate gifts", "pens", "wristbands", "umbrellas", "mousepads"],
    description: "Pens, mousepads, key holders, wristbands and umbrellas.",
    fallbackIcon: "🎁",
  },
  {
    name: "Graphic Design",
    slug: "graphic-design",
    aliases: ["design", "logo design", "artwork", "company profile design"],
    description: "Logos, artwork and print ready design.",
    fallbackIcon: "🎨",
  },
  {
    name: "Digital Printing",
    slug: "digital-printing",
    aliases: ["document printing", "photocopy", "binding", "lamination"],
    description: "Document printing, binding and lamination.",
    fallbackIcon: "🖨️",
  },
  {
    name: "Election Printing",
    slug: "election-printing",
    aliases: ["campaign printing", "campaign posters", "campaign t-shirts"],
    description: "Campaign posters, t shirts, caps, banners and flags.",
    fallbackIcon: "🗳️",
  },

];

/** The only categories the store sells. Everything else is hidden from the site. */
export const STORE_CATEGORY_SLUGS = MAIN_NAV_CATEGORIES.map((category) => category.slug);

export const LAPTOP_CATEGORY_SLUGS = ["business-cards", "flyers", "posters", "banners", "events-display", "branded-apparel", "t-shirts", "mugs-drinkware", "stickers-vehicle-branding", "signage", "stationery", "booklets-magazines", "packaging-labels", "photo-printing-framing", "promotional-items", "graphic-design", "digital-printing", "election-printing"];

export const HOMEPAGE_CATEGORY_SECTION_SLUGS = ["business-cards", "banners", "stationery"] as const;

/** Price bands for the "Shop by budget" chips on listing pages (KSh). */
export const BUDGET_BANDS: { label: string; min?: number; max?: number }[] = [
  { label: "Under KSh 20k", max: 20000 },
  { label: "KSh 20k to 40k", min: 20000, max: 40000 },
  { label: "KSh 40k to 60k", min: 40000, max: 60000 },
  { label: "KSh 60k to 100k", min: 60000, max: 100000 },
  { label: "Over KSh 100k", min: 100000 },
];

export const NAVIGATION_MENU_GROUPS: NavigationMenuGroupDefinition[] = [
  {
    id: "business-printing",
    name: "Business Printing",
    aliases: ["office printing", "corporate printing"],
    categorySlugs: ["business-cards", "flyers", "posters", "stationery", "booklets-magazines", "digital-printing"],
    description: "Business cards, flyers, posters, stationery and company profiles.",
  },
  {
    id: "banners-signage",
    name: "Banners & Signage",
    aliases: ["banners", "signage", "large format"],
    categorySlugs: ["banners", "events-display", "signage", "stickers-vehicle-branding"],
    description: "Banners, event displays, signage, stickers and vehicle branding.",
  },
  {
    id: "branding-apparel",
    name: "Branding & Apparel",
    aliases: ["apparel", "branding", "gifts"],
    categorySlugs: ["branded-apparel", "t-shirts", "mugs-drinkware", "promotional-items"],
    description: "Branded t shirts, apparel, mugs and promotional gifts.",
  },
  {
    id: "packaging-photo",
    name: "Packaging & Photo",
    aliases: ["packaging", "photo"],
    categorySlugs: ["packaging-labels", "photo-printing-framing"],
    description: "Packaging, labels, photo printing and framing.",
  },
  {
    id: "design-services",
    name: "Design Services",
    aliases: ["design", "graphic design"],
    categorySlugs: ["graphic-design"],
    description: "Logo and graphic design services.",
  },
  {
    id: "election-printing",
    name: "Election Printing",
    aliases: ["campaign printing"],
    categorySlugs: ["election-printing"],
    description: "Fast campaign and election printing.",
  },

];

/** Hidden group (not in the menu) so old /products?group=laptops links show every laptop. */
const ALL_LAPTOPS_GROUP: NavigationMenuGroupDefinition = {
  id: "laptops",
  name: "Laptops",
  aliases: ["laptop computers", "all laptops"],
  categorySlugs: LAPTOP_CATEGORY_SLUGS,
  description: "Refurbished, new and gaming laptops.",
};

/** True when a category name from the database belongs to one of the store categories. */
export function isStoreCategory(value?: string | null) {
  return Boolean(resolveCategory(value));
}

export function normalizeCatalogValue(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function resolveCategory(value?: string | null) {
  if (!value) {
    return null;
  }

  const normalizedValue = normalizeCatalogValue(value);

  return (
    MAIN_NAV_CATEGORIES.find((category) => {
      const candidates = [category.name, category.slug, ...category.aliases];
      return candidates.some(
        (candidate) => normalizeCatalogValue(candidate) === normalizedValue,
      );
    }) ?? null
  );
}

export function resolveNavigationGroup(value?: string | null) {
  if (!value) {
    return null;
  }

  const normalizedValue = normalizeCatalogValue(value);

  return (
    [...NAVIGATION_MENU_GROUPS, ALL_LAPTOPS_GROUP].find((group) => {
      const candidates = [group.name, group.id, ...group.aliases];
      return candidates.some(
        (candidate) => normalizeCatalogValue(candidate) === normalizedValue,
      );
    }) ?? null
  );
}

export function matchesNavigationGroup(
  value: string,
  group: NavigationMenuGroupDefinition,
) {
  const matchedCategory = resolveCategory(value);

  if (
    matchedCategory &&
    group.categorySlugs.includes(matchedCategory.slug)
  ) {
    return true;
  }

  const normalizedValue = normalizeCatalogValue(value);
  return [group.name, group.id, ...group.aliases].some(
    (candidate) => normalizeCatalogValue(candidate) === normalizedValue,
  );
}

export function getCategoryPath(value?: string | null) {
  if (!value) {
    return "/products";
  }

  const category = resolveCategory(value);
  return category
    ? `/category/${category.slug}`
    : `/products?category=${encodeURIComponent(value)}`;
}

export function getNavigationGroupPath(value?: string | null) {
  const group = resolveNavigationGroup(value);

  if (!group) {
    return "/products";
  }

  return `/products?group=${encodeURIComponent(group.id)}`;
}

export function formatProductCondition(
  value?: string | null,
): "New" | "Refurbished" {
  return normalizeProductCondition(value) === "refurbished"
    ? "Refurbished"
    : "New";
}

export function normalizeProductCondition(
  value?: string | null,
): ProductCondition {
  return normalizeCatalogValue(value || "") === "refurbished"
    ? "refurbished"
    : "new";
}
