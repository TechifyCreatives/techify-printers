import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/Navbar";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { ShoppingCart } from "lucide-react";
import { PRODUCT_GRID_CLASS, ProductCard } from "@/components/ProductCard";
import { WhatsAppOrderButton } from "@/components/WhatsAppOrderButton";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { buildCategorySchema, buildBreadcrumbSchema } from "@/lib/seo";
import {
  BUDGET_BANDS,
  matchesNavigationGroup,
  normalizeCatalogValue,
  resolveNavigationGroup,
  resolveCategory,
} from "@/lib/catalog";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";
import { invalidateStoreCatalog, loadStoreCatalog, searchProducts } from "@/lib/search";
import { logSearch } from "@/lib/searchLog";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { HScroll } from "@/components/HScroll";

const ITEMS_PER_PAGE = 12;

interface CategoryRecord {
  id: string;
  name: string;
}

interface Product {
  brand: string | null;
  categories?: { name: string } | null;
  category_id: string;
  condition: string | null;
  created_at: string;
  description: string;
  discount_price: number | null;
  featured: boolean;
  id: string;
  images: string[] | null;
  name: string;
  price: number;
  stock: number;
  tags?: string[] | null;
  updated_at: string;
}

// Page titles and descriptions built around what Kenyan shoppers search for.
const CATEGORY_SEO: Record<string, { title: string; description: string; keywords: string }> = {
  "refurbished-laptops": {
    title: "Refurbished Laptops Price in Kenya | Ex-UK HP, Dell & Lenovo",
    description:
      "Buy tested refurbished ex-UK laptops in Kenya: HP EliteBook, HP ProBook, Lenovo ThinkPad, Dell Latitude and MacBook, with warranty. Shop by budget, pay with M-Pesa, delivery to all 47 counties.",
    keywords:
      "refurbished laptops Kenya, refurbished laptops price in Kenya, ex-UK laptops Nairobi, used laptops Kenya, second hand laptops Nairobi, HP EliteBook price in Kenya, Lenovo ThinkPad price in Kenya, Dell Latitude price in Kenya, cheap laptops Kenya, student laptops Kenya, laptops under 20000 Kenya",
  },
  "new-laptops": {
    title: "New Laptops Price in Kenya | HP, Lenovo, Dell, ASUS",
    description:
      "Brand new laptops in Kenya with full manufacturer warranty: HP, Lenovo, Dell, ASUS, Acer and Apple. Best prices, M-Pesa payment and fast delivery countrywide.",
    keywords:
      "new laptops Kenya, brand new laptops price in Kenya, HP laptops price in Kenya, Lenovo laptops Kenya, Dell laptops Kenya, ASUS laptops Kenya, MacBook price in Kenya, laptops Nairobi",
  },
  "gaming-laptops": {
    title: "Gaming Laptops Price in Kenya | HP Omen, ASUS ROG, Lenovo Legion",
    description:
      "Gaming laptops in Kenya with dedicated NVIDIA RTX graphics: HP Omen, HP Victus, ASUS ROG, ASUS TUF, Lenovo Legion and more. Pay with M-Pesa, delivery to all 47 counties.",
    keywords:
      "gaming laptops Kenya, gaming laptop price in Kenya, HP Omen price in Kenya, HP Victus Kenya, ASUS ROG Kenya, ASUS TUF Kenya, Lenovo Legion Kenya, RTX laptop Kenya",
  },
  "printers-scanners": {
    title: "Printers Price in Kenya | Epson EcoTank, HP LaserJet, Canon",
    description:
      "Printers and scanners in Kenya for home and office: Epson EcoTank ink tank printers, HP LaserJet, Canon and more, plus ink and toner. Best prices and countrywide delivery.",
    keywords:
      "printers price in Kenya, Epson EcoTank price in Kenya, Epson L3250 price in Kenya, HP LaserJet price in Kenya, Canon printers Kenya, scanners Kenya, ink tank printer Kenya, office printers Nairobi",
  },
  accessories: {
    title: "Computer Accessories Price in Kenya | SSD, RAM, Chargers, Keyboards",
    description:
      "Laptop and computer accessories in Kenya: SSDs, RAM, external hard drives, laptop chargers and batteries, keyboards, mice, routers and more. Pay with M-Pesa, fast delivery.",
    keywords:
      "computer accessories Kenya, laptop accessories Nairobi, SSD price in Kenya, RAM price in Kenya, laptop charger price in Kenya, laptop battery Kenya, wireless keyboard and mouse Kenya, external hard drive price in Kenya, router price in Kenya",
  },
  all: {
    title: "Laptops, Printers & Accessories Price in Kenya",
    description:
      "Shop refurbished, new and gaming laptops, printers, scanners and computer accessories at the best prices in Kenya. Pay with M-Pesa, order on WhatsApp, delivery to all 47 counties.",
    keywords:
      "laptops price in Kenya, refurbished laptops Kenya, printers price in Kenya, computer accessories Kenya, laptop shop Nairobi, buy laptops online Kenya",
  },
};
CATEGORY_SEO.printers = CATEGORY_SEO["printers-scanners"];

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const { addItem } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();
  const { slug } = useParams<{ slug: string }>();

  const searchQuery = searchParams.get("search");
  const groupQuery = searchParams.get("group");
  const categoryInput = slug || searchParams.get("category");
  const brandQuery = searchParams.get("brand");
  const tagQuery = searchParams.get("tag");
  const conditionQuery = searchParams.get("condition");
  const featuredQuery = searchParams.get("featured");
  const dealsQuery = searchParams.get("deals");
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");
  const resolvedNavigationGroup = resolveNavigationGroup(groupQuery);
  const resolvedCategory = resolveCategory(categoryInput);

  useEffect(() => {
    setSelectedBrand(brandQuery || "all");
  }, [brandQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    groupQuery,
    categoryInput,
    brandQuery,
    tagQuery,
    conditionQuery,
    featuredQuery,
    dealsQuery,
    minPrice,
    maxPrice,
  ]);

  const applyClientFilters = useCallback(
    (sourceProducts: Product[]) => {
      let filtered = [...sourceProducts];

      if (tagQuery) {
        filtered = filtered.filter((product) =>
          product.tags?.some(
            (tag) =>
              normalizeCatalogValue(tag) === normalizeCatalogValue(tagQuery),
          ),
        );
      }

      if (conditionQuery) {
        filtered = filtered.filter(
          (product) =>
            normalizeCatalogValue(product.condition || "new") ===
            normalizeCatalogValue(conditionQuery),
        );
      }

      if (featuredQuery === "1") {
        filtered = filtered.filter((product) => product.featured);
      }

      if (dealsQuery === "1") {
        filtered = filtered.filter(
          (product) =>
            typeof product.discount_price === "number" &&
            product.discount_price > 0 &&
            product.discount_price < product.price,
        );
      }

      if (selectedBrand !== "all") {
        filtered = filtered.filter(
          (product) =>
            normalizeCatalogValue(product.brand || "") === normalizeCatalogValue(selectedBrand),
        );
      }

      return filtered;
    },
    [conditionQuery, dealsQuery, featuredQuery, selectedBrand, tagQuery],
  );

  const applyFilters = useCallback(() => {
    const filtered = applyClientFilters(allProducts);

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    setProducts(filtered.slice(startIndex, endIndex));
  }, [allProducts, applyClientFilters, currentPage]);

  const [didYouMean, setDidYouMean] = useState<string | null>(null);
  const [partialMatches, setPartialMatches] = useState(false);

  const fetchProducts = useCallback(async (force = false) => {
    setLoading(true);

    try {
      // Only Laptops, Printers & Scanners and Accessories are ever shown.
      let catalog = (await loadStoreCatalog(force)) as unknown as (Product & {
        categoryName?: string | null;
      })[];

      if (resolvedNavigationGroup) {
        catalog = catalog.filter((product) =>
          product.categoryName
            ? matchesNavigationGroup(product.categoryName, resolvedNavigationGroup)
            : false,
        );
      }

      if (categoryInput) {
        catalog = catalog.filter((product) => {
          if (!product.categoryName) return false;
          if (resolvedCategory) {
            return resolveCategory(product.categoryName)?.slug === resolvedCategory.slug;
          }
          return (
            normalizeCatalogValue(product.categoryName) ===
            normalizeCatalogValue(categoryInput)
          );
        });
      }

      if (minPrice) {
        const min = parseFloat(minPrice);
        catalog = catalog.filter((product) => (product.discount_price || product.price) >= min);
      }

      if (maxPrice) {
        const max = parseFloat(maxPrice);
        catalog = catalog.filter((product) => (product.discount_price || product.price) <= max);
      }

      // Brand chips list every brand in this view, so shoppers can switch brands.
      const uniqueBrands = Array.from(
        new Set(
          catalog
            .map((product) => product.brand?.trim())
            .filter((brand): brand is string => Boolean(brand)),
        ),
      ).sort((left, right) => left.localeCompare(right));
      setBrands(uniqueBrands);

      if (searchQuery) {
        const result = searchProducts(catalog, searchQuery);
        setAllProducts(result.products);
        setDidYouMean(result.didYouMean);
        setPartialMatches(!result.exact);
        logSearch({
          categoryGroup: resolvedNavigationGroup?.id || resolvedCategory?.slug || null,
          query: searchQuery,
          resultsCount: result.exact ? result.products.length : 0,
          source: "search",
        });
      } else {
        setAllProducts(catalog);
        setDidYouMean(null);
        setPartialMatches(false);
      }
    } catch (error) {
      console.error("Failed to load products:", error);
      setAllProducts([]);
      setBrands([]);
    }

    setLoading(false);
  }, [
    categoryInput,
    maxPrice,
    minPrice,
    resolvedCategory,
    resolvedNavigationGroup,
    searchQuery,
  ]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const channel = supabase
      .channel("products-catalog-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          invalidateStoreCatalog();
          fetchProducts(true);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        () => {
          invalidateStoreCatalog();
          fetchProducts(true);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchProducts]);

  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  const filteredProducts = applyClientFilters(allProducts);

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE);

  const handleFilterChange = (filters: {
    search: string;
    minPrice?: number;
    maxPrice?: number;
  }) => {
    const params = new URLSearchParams(searchParams);

    if (filters.search) {
      params.set("search", filters.search);
    } else {
      params.delete("search");
    }

    if (filters.minPrice !== undefined) {
      params.set("minPrice", filters.minPrice.toString());
    } else {
      params.delete("minPrice");
    }

    if (filters.maxPrice !== undefined) {
      params.set("maxPrice", filters.maxPrice.toString());
    } else {
      params.delete("maxPrice");
    }

    setSearchParams(params);
  };

  const handleAddToCart = (product: Product) => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.discount_price || product.price,
      image: product.images?.[0],
    });
  };

  const collectionTitle = resolvedNavigationGroup?.name || resolvedCategory?.name || "Products";
  const pageTitle = searchQuery
    ? collectionTitle === "Products"
      ? `Search results for "${searchQuery}"`
      : `${collectionTitle}: Search results for "${searchQuery}"`
    : tagQuery
      ? `${collectionTitle}: ${tagQuery}`
      : dealsQuery === "1"
        ? `${collectionTitle} Deals`
        : featuredQuery === "1"
          ? `${collectionTitle} Featured Picks`
          : conditionQuery
            ? `${collectionTitle}: ${conditionQuery}`
            : resolvedNavigationGroup?.name ||
              resolvedCategory?.name ||
              (brandQuery ? `${brandQuery} Products` : "All Products");

  const seoKey = resolvedNavigationGroup?.id || resolvedCategory?.slug || "";
  const seoMeta =
    CATEGORY_SEO[seoKey] ||
    (searchQuery
      ? {
          title: `${searchQuery} Price in Kenya`,
          description: `Shop ${searchQuery} at the best price in Kenya at Techify Store Africa. Pay with M-Pesa, order on WhatsApp and get delivery to all 47 counties.`,
          keywords: `${searchQuery} price in Kenya, buy ${searchQuery} Nairobi, ${searchQuery} Kenya, ${searchQuery} for sale Kenya`,
        }
      : CATEGORY_SEO.all);

  const resultCount = filteredProducts.length;

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={seoMeta.title}
        description={seoMeta.description}
        keywords={seoMeta.keywords}
        canonical={
          resolvedCategory
            ? `https://www.techifystore.africa/category/${resolvedCategory.slug}`
            : "https://www.techifystore.africa/products"
        }
        jsonLd={
          resolvedCategory
            ? [
                buildCategorySchema({
                  name: resolvedCategory.name,
                  slug: resolvedCategory.slug,
                  productCount: resultCount,
                }),
                buildBreadcrumbSchema([
                  { name: "Home", url: "/" },
                  { name: "Products", url: "/products" },
                  { name: resolvedCategory.name, url: `/category/${resolvedCategory.slug}` },
                ]),
              ]
            : undefined
        }
      />
      <Navbar />

      <div className="container mx-auto px-4 py-8 mb-20 md:mb-0">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">{pageTitle}</h1>
          <p className="text-muted-foreground">
            {loading ? "Loading..." : `${resultCount} products found`}
          </p>
          {!loading && didYouMean ? (
            <p className="mt-1 text-sm">
              Did you mean{" "}
              <button
                type="button"
                className="font-semibold text-primary hover:underline"
                onClick={() => {
                  const params = new URLSearchParams(searchParams);
                  params.set("search", didYouMean);
                  setSearchParams(params);
                }}
              >
                {didYouMean}
              </button>
              ?
            </p>
          ) : null}
          {!loading && partialMatches && resultCount > 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">
              No exact match for "{searchQuery}". Showing the closest products.{" "}
                <a
                  href={`${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(`Hello Techify, do you have: ${searchQuery}?`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#128C7E] underline"
                >
                  Ask us on WhatsApp
                </a>{" "}
                and we will source it for you.
            </p>
          ) : null}
        </div>

        <div className="mb-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Shop by budget
            </p>
            <HScroll className="-mx-4 md:mx-0" innerClassName="gap-2 px-4 pb-1 pr-12 md:flex-wrap md:overflow-visible md:px-0 md:pr-0" hint="Swipe for more">
              {[{ label: "Any price" } as (typeof BUDGET_BANDS)[number], ...BUDGET_BANDS].map((band) => {
                const currentMin = searchParams.get("minPrice") || "";
                const currentMax = searchParams.get("maxPrice") || "";
                const isActive =
                  (band.min ? String(band.min) : "") === currentMin &&
                  (band.max ? String(band.max) : "") === currentMax;
                return (
                  <button
                    key={band.label}
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams(searchParams);
                      if (band.min) params.set("minPrice", String(band.min));
                      else params.delete("minPrice");
                      if (band.max) params.set("maxPrice", String(band.max));
                      else params.delete("maxPrice");
                      params.delete("page");
                      setSearchParams(params);
                    }}
                    className={
                      "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors " +
                      (isActive
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card hover:border-primary hover:text-primary")
                    }
                    aria-pressed={isActive}
                  >
                    {band.label}
                  </button>
                );
              })}
            </HScroll>
          </div>

          {brands.length > 0 && (
          <div className="mb-5">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Shop by brand
            </p>
            <HScroll className="-mx-4 md:mx-0" innerClassName="gap-2 px-4 pb-1 pr-12 md:flex-wrap md:overflow-visible md:px-0 md:pr-0" hint="Swipe for more">
              {["all", ...brands].map((brand) => {
                const isActive =
                  brand === "all"
                    ? selectedBrand === "all"
                    : normalizeCatalogValue(selectedBrand) === normalizeCatalogValue(brand);
                return (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams(searchParams);
                      if (brand === "all") {
                        params.delete("brand");
                      } else {
                        params.set("brand", brand);
                      }
                      setSearchParams(params);
                    }}
                    className={
                      "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors " +
                      (isActive
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card hover:border-primary hover:text-primary")
                    }
                    aria-pressed={isActive}
                  >
                    {brand === "all" ? "All Brands" : brand}
                  </button>
                );
              })}
            </HScroll>
          </div>
        )}

        {loading ? (
          <div className={PRODUCT_GRID_CLASS}>
            {Array.from({ length: 8 }).map((_, index) => (
              <Card key={index} className="animate-pulse">
                <CardHeader className="p-0">
                  <div className="aspect-square bg-muted rounded-t-lg" />
                </CardHeader>
                <CardContent className="p-4 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-full" />
                  <div className="h-6 bg-muted rounded w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🔍</div>
            <h2 className="text-2xl font-semibold mb-2">
              {searchQuery ? `We don't have "${searchQuery}" listed yet` : "No products found"}
            </h2>
            <p className="text-muted-foreground mb-4">
              {searchQuery
                ? "We've noted your request. Message us and we'll source it for you."
                : "Try adjusting your search or filters"}
            </p>
            {searchQuery ? (
              <a
                href={`${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(`Hello Techify, do you have: ${searchQuery}?`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mb-4 inline-flex items-center rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1ebe5b]"
              >
                <WhatsAppIcon className="mr-2 h-5 w-5" />
                Ask on WhatsApp
              </a>
            ) : null}
            <br />
            <Button
              onClick={() => {
                setSearchParams(new URLSearchParams());
                setSelectedBrand("all");
              }}
            >
              Clear all filters
            </Button>
          </div>
        ) : (
          <div className={PRODUCT_GRID_CLASS}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} onAddToCart={(item) => handleAddToCart(item as typeof product)} />
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <Pagination className="mt-8">
            <PaginationContent>
              {currentPage > 1 && (
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => {
                      setCurrentPage(currentPage - 1);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="cursor-pointer"
                  />
                </PaginationItem>
              )}

              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (page) => {
                  if (
                    page === 1 ||
                    page === totalPages ||
                    (page >= currentPage - 1 && page <= currentPage + 1)
                  ) {
                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          onClick={() => {
                            setCurrentPage(page);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          isActive={currentPage === page}
                          className="cursor-pointer"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    );
                  }
                  return null;
                },
              )}

              {currentPage < totalPages && (
                <PaginationItem>
                  <PaginationNext
                    onClick={() => {
                      setCurrentPage(currentPage + 1);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="cursor-pointer"
                  />
                </PaginationItem>
              )}
            </PaginationContent>
          </Pagination>
        )}
      </div>
      <Footer />
    </div>
  );
}
