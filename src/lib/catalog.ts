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
    name: "Refurbished Laptops",
    slug: "refurbished-laptops",
    aliases: ["refurbished laptop", "refurbished", "ex uk laptops", "ex-uk laptops", "used laptops", "laptops", "laptop", "notebooks"],
    description: "Tested ex-UK business laptops from HP, Dell and Lenovo with warranty.",
    fallbackIcon: "💻",
  },
  {
    name: "Accessories",
    slug: "accessories",
    aliases: ["accessory", "computer accessories", "peripherals", "storage", "networking", "keyboard and mouse", "laptop battery", "ink and toner"],
    description: "Storage, networking, keyboards, mice, batteries and essential add-ons.",
    fallbackIcon: "🎧",
  },
  {
    name: "New Laptops",
    slug: "new-laptops",
    aliases: ["new laptop", "brand new laptops", "brand new laptop"],
    description: "Brand new laptops with full manufacturer warranty.",
    fallbackIcon: "🆕",
  },
  {
    name: "Gaming Laptops",
    slug: "gaming-laptops",
    aliases: ["gaming laptop", "gaming", "rtx laptops"],
    description: "High performance laptops with dedicated graphics for gaming and creative work.",
    fallbackIcon: "🎮",
  },
  {
    name: "Printers & Scanners",
    slug: "printers",
    aliases: ["printer", "printers", "printers and scanners", "printers scanners", "printers-scanners", "scanner", "scanners"],
    description: "Printers, scanners, ink and toner for home and office.",
    fallbackIcon: "🖨️",
  },
];

/** The only categories the store sells. Everything else is hidden from the site. */
export const STORE_CATEGORY_SLUGS = MAIN_NAV_CATEGORIES.map((category) => category.slug);

export const LAPTOP_CATEGORY_SLUGS = ["refurbished-laptops", "new-laptops", "gaming-laptops"];

export const HOMEPAGE_CATEGORY_SECTION_SLUGS = ["refurbished-laptops", "printers", "accessories"] as const;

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
    id: "refurbished-laptops",
    name: "Refurbished Laptops",
    aliases: ["refurbished", "ex uk laptops", "used laptops"],
    categorySlugs: ["refurbished-laptops"],
    description: "Tested ex-UK business laptops with warranty.",
  },
  {
    id: "accessories",
    name: "Accessories",
    aliases: ["accessory", "peripherals", "add-ons"],
    categorySlugs: ["accessories"],
    description: "Storage, networking, keyboards, mice and more.",
  },
  {
    id: "new-laptops",
    name: "New Laptops",
    aliases: ["brand new laptops"],
    categorySlugs: ["new-laptops"],
    description: "Brand new laptops with manufacturer warranty.",
  },
  {
    id: "gaming-laptops",
    name: "Gaming Laptops",
    aliases: ["gaming"],
    categorySlugs: ["gaming-laptops"],
    description: "Dedicated graphics for gaming and creative work.",
  },
  {
    id: "printers-scanners",
    name: "Printers & Scanners",
    aliases: ["printers and scanners", "printer and scanner", "office printing"],
    categorySlugs: ["printers"],
    description: "Print, scan, ink and toner for homes and businesses.",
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
