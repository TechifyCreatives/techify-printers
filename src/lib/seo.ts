/**
 * SEO Structured Data Builders
 *
 * Produces JSON-LD objects (without @context — the SEO component wraps them
 * in an @graph array under https://schema.org).
 */

const BASE_URL = "https://techify-printers.vercel.app";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface ProductSchemaInput {
  id: string;
  name: string;
  description: string | null;
  price: number;
  discountPrice?: number | null;
  images?: string[] | null;
  brand?: string | null;
  sku?: string | null;
  condition?: string | null;
  stock?: number | null;
  categoryName?: string | null;
  categorySlug?: string | null;
}

export interface CategorySchemaInput {
  name: string;
  slug: string;
  productCount?: number;
}

// ─── Builders ─────────────────────────────────────────────────────────────────

/**
 * Organization schema — represents Techify Kenya as a business.
 */
export function buildOrganizationSchema(): Record<string, unknown> {
  return {
    "@type": "Organization",
    name: "Techify Kenya",
    url: BASE_URL,
    logo: `${BASE_URL}/android-chrome-512x512.png`,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      areaServed: "KE",
      availableLanguage: "English",
    },
    address: {
      "@type": "PostalAddress",
      addressCountry: "KE",
    },
    sameAs: [],
  };
}

/**
 * WebSite schema with SearchAction — enables Google Sitelinks Searchbox.
 */
export function buildWebSiteSchema(): Record<string, unknown> {
  return {
    "@type": "WebSite",
    url: BASE_URL,
    name: "Techify Kenya",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${BASE_URL}/products?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * BreadcrumbList schema.
 */
export function buildBreadcrumbSchema(
  items: BreadcrumbItem[],
): Record<string, unknown> {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${BASE_URL}${item.url}`,
    })),
  };
}

/**
 * Product schema for a product detail page.
 */
export function buildProductSchema(
  product: ProductSchemaInput,
): Record<string, unknown> {
  const effectivePrice = product.discountPrice ?? product.price;
  const availability =
    product.stock == null || product.stock > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const schema: Record<string, unknown> = {
    "@type": "Product",
    name: product.name,
    description: product.description || product.name,
    url: `${BASE_URL}/products/${product.id}`,
    offers: {
      "@type": "Offer",
      url: `${BASE_URL}/products/${product.id}`,
      priceCurrency: "KES",
      price: effectivePrice,
      availability,
      seller: {
        "@type": "Organization",
        name: "Techify Kenya",
      },
    },
  };

  if (product.images?.length) {
    schema.image = product.images.slice(0, 5);
  }

  if (product.brand) {
    schema.brand = { "@type": "Brand", name: product.brand };
  }

  if (product.sku) {
    schema.sku = product.sku;
  }

  if (product.condition) {
    const conditionMap: Record<string, string> = {
      new: "https://schema.org/NewCondition",
      refurbished: "https://schema.org/RefurbishedCondition",
      used: "https://schema.org/UsedCondition",
      "open-box": "https://schema.org/OpenBoxCondition",
    };
    const normalized = product.condition.toLowerCase().replace("_", "-");
    const schemaCondition = conditionMap[normalized];
    if (schemaCondition) {
      (schema.offers as Record<string, unknown>).itemCondition = schemaCondition;
    }
  }

  if (product.categoryName && product.categorySlug) {
    schema.category = product.categoryName;
  }

  return schema;
}

/**
 * ItemList schema for a category/search results page.
 */
export function buildCategorySchema(
  input: CategorySchemaInput,
): Record<string, unknown> {
  return {
    "@type": "CollectionPage",
    name: `${input.name} - Techify Kenya`,
    url: `${BASE_URL}/category/${input.slug}`,
    description: `Browse ${input.productCount ?? ""} ${input.name} products at Techify Kenya. Fast delivery across Kenya.`,
  };
}

/**
 * Local business schema — for the homepage.
 */
export function buildLocalBusinessSchema(): Record<string, unknown> {
  return {
    "@type": "Store",
    name: "Techify Kenya",
    description: "Business cards, banners, signage and branding printed fast across Kenya.",
    url: BASE_URL,
    logo: `${BASE_URL}/android-chrome-512x512.png`,
    priceRange: "KSh 1,000 – KSh 500,000",
    address: {
      "@type": "PostalAddress",
      addressCountry: "KE",
    },
    paymentAccepted: "Cash, M-Pesa, Credit Card",
    currenciesAccepted: "KES",
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      opens: "08:00",
      closes: "20:00",
    },
  };
}
