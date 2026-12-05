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
  all: {
    title: "Printing Services in Kenya",
    description: "Business cards, banners, signage, branding and promotional printing across Kenya. Order on WhatsApp or pay with M-Pesa.",
    keywords: "printing Kenya, business cards, banners, signage, branding, Nairobi printing, Techify Printers",
  },
  "business-cards": {
    title: "Business Cards in Kenya",
    description: "Business cards in matte, gloss and spot UV finishes in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "business cards Kenya, business cards printing Nairobi, Techify Printers",
  },
  "flyers": {
    title: "Flyers in Kenya",
    description: "Flyers and brochures in A6, A5 and A4 in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "flyers Kenya, flyers printing Nairobi, Techify Printers",
  },
  "posters": {
    title: "Posters in Kenya",
    description: "Posters from A3 up to A0 in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "posters Kenya, posters printing Nairobi, Techify Printers",
  },
  "banners": {
    title: "Banners in Kenya",
    description: "Roll up, pull up, popup and PVC banners in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "banners Kenya, banners printing Nairobi, Techify Printers",
  },
  "events-display": {
    title: "Events Display in Kenya",
    description: "Backdrops, pop up stands and event displays in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "events display Kenya, events display printing Nairobi, Techify Printers",
  },
  "branded-apparel": {
    title: "Branded Apparel in Kenya",
    description: "Branded t-shirts, hoodies and staff uniforms in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "branded apparel Kenya, branded apparel printing Nairobi, Techify Printers",
  },
  "t-shirts": {
    title: "T-Shirts in Kenya",
    description: "Custom printed and branded t-shirts in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "t-shirts Kenya, t-shirts printing Nairobi, Techify Printers",
  },
  "mugs-drinkware": {
    title: "Mugs & Drinkware in Kenya",
    description: "Branded mugs, flasks and water bottles in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "mugs and drinkware Kenya, mugs and drinkware printing Nairobi, Techify Printers",
  },
  "stickers-vehicle-branding": {
    title: "Stickers & Vehicle Branding in Kenya",
    description: "Stickers, labels and full vehicle branding in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "stickers and vehicle branding Kenya, stickers and vehicle branding printing Nairobi, Techify Printers",
  },
  "signage": {
    title: "Signage in Kenya",
    description: "3D signs, sign boards and directional signage in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "signage Kenya, signage printing Nairobi, Techify Printers",
  },
  "stationery": {
    title: "Stationery in Kenya",
    description: "Letterheads, receipt books and company stationery in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "stationery Kenya, stationery printing Nairobi, Techify Printers",
  },
  "booklets-magazines": {
    title: "Booklets & Magazines in Kenya",
    description: "Booklets, magazines and company profiles in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "booklets and magazines Kenya, booklets and magazines printing Nairobi, Techify Printers",
  },
  "packaging-labels": {
    title: "Packaging & Labels in Kenya",
    description: "Custom boxes, packaging and product labels in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "packaging and labels Kenya, packaging and labels printing Nairobi, Techify Printers",
  },
  "photo-printing-framing": {
    title: "Photo Printing & Framing in Kenya",
    description: "Photo printing and framing in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "photo printing and framing Kenya, photo printing and framing printing Nairobi, Techify Printers",
  },
  "promotional-items": {
    title: "Promotional Items in Kenya",
    description: "Branded pens, gifts and promotional items in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "promotional items Kenya, promotional items printing Nairobi, Techify Printers",
  },
  "graphic-design": {
    title: "Graphic Design in Kenya",
    description: "Logo design and graphic design services in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "graphic design Kenya, graphic design printing Nairobi, Techify Printers",
  },
  "digital-printing": {
    title: "Digital Printing in Kenya",
    description: "Fast digital printing for short runs in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "digital printing Kenya, digital printing printing Nairobi, Techify Printers",
  },
  "election-printing": {
    title: "Election Printing in Kenya",
    description: "Campaign posters, t-shirts and election materials in Kenya. Upload your artwork, pay with M-Pesa, fast delivery to all 47 counties.",
    keywords: "election printing Kenya, election printing printing Nairobi, Techify Printers",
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
      // Catalog is loaded from the store and filtered by the active navigation group.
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
            ? `https://techify-printers.vercel.app/category/${resolvedCategory.slug}`
            : "https://techify-printers.vercel.app/products"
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
