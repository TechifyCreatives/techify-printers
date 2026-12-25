import { imageFallback, optimizedImage } from "@/lib/image";
import { Navbar } from "@/components/Navbar";
import { HeroCarousel } from "@/components/HeroCarousel";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Headphones, Shield, ShoppingCart, Truck } from "lucide-react";
import { PRODUCT_GRID_CLASS, ProductCard } from "@/components/ProductCard";
import { WhatsAppOrderButton } from "@/components/WhatsAppOrderButton";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { DynamicPromoBanner } from "@/components/DynamicPromoBanners";
import {
  getCategoryPath,
  normalizeCatalogValue,
  resolveCategory,
} from "@/lib/catalog";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";
import { HScroll } from "@/components/HScroll";
import { HomeSeoContent, buildHomeFaqSchema } from "@/components/HomeSeoContent";

interface CategoryRecord {
  created_at: string;
  description: string | null;
  id: string;
  image_url: string | null;
  name: string;
}

interface DisplayCategory {
  description: string;
  href: string;
  id: string;
  image_url: string | null;
  name: string;
  slug: string;
}

interface Product {
  brand: string | null;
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
}

interface HomepageSection {
  ctaLabel?: string;
  href?: string;
  products: Product[];
  title: string;
}

const CATEGORY_PLACEHOLDER_IMAGE = "/placeholder.svg";

const HOME_JSON_LD = [buildHomeFaqSchema()];

const HOME_SECTION_DEFINITIONS = [
  {
    ctaLabel: "View all business cards",
    slug: "business-cards",
    title: "Business Cards",
  },
  {
    ctaLabel: "View All Banners",
    slug: "banners",
    title: "Banners & Displays",
  },
  {
    ctaLabel: "View all stationery",
    slug: "stationery",
    title: "Stationery",
  },
] as const;

type HomepageSectionDefinition = (typeof HOME_SECTION_DEFINITIONS)[number];

function HomepageProductSection({
  ctaLabel,
  href,
  loading,
  onAddToCart,
  products,
  title,
}: HomepageSection & {
  loading: boolean;
  onAddToCart: (product: Product) => void;
}) {
  return (
    <section className="mb-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
        {href && ctaLabel ? (
          <Link to={href}>
            <Button variant="outline" size="sm">
              <span className="sm:hidden">View all</span>
              <span className="hidden sm:inline">{ctaLabel}</span>
            </Button>
          </Link>
        ) : null}
      </div>

      {loading ? (
        <div className={PRODUCT_GRID_CLASS}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={`${title}-skeleton-${index}`} className="animate-pulse">
              <CardHeader className="p-0">
                <div className="aspect-square rounded-t-lg bg-muted" />
              </CardHeader>
              <CardContent className="space-y-2 p-4">
                <div className="h-4 w-3/4 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
                <div className="h-6 w-1/3 rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : products.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground">
            Products for this section will appear here as soon as they are added
            in the admin dashboard.
          </CardContent>
        </Card>
      ) : (
        <HScroll innerClassName="snap-x snap-mandatory gap-3 pb-1 sm:gap-4" hint="Swipe for more" ariaLabel={title}>
          {products.map((product) => (
            <div key={product.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] md:w-[23.5%] lg:w-[18.8%]">
              <ProductCard product={product} onAddToCart={(item) => onAddToCart(item as typeof product)} />
            </div>
          ))}
          {href ? (
            <Link
              to={href}
              className="flex w-[40%] shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-xl border border-dashed bg-muted/40 p-4 text-center text-sm font-semibold text-primary sm:w-[23%] md:w-[18%] lg:w-[14%]"
            >
              View all
              <span className="text-xs font-normal text-muted-foreground">{title}</span>
            </Link>
          ) : null}
        </HScroll>
      )}
    </section>
  );
}

export default function Index() {
  const [categories, setCategories] = useState<DisplayCategory[]>([]);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>(
    [],
  );
  const [loadingHomepage, setLoadingHomepage] = useState(true);
  const { addItem } = useCart();

  const fetchProductsForCategoryIds = useCallback(
    async (categoryIds: string[], limit: number, featuredOnly = false) => {
      if (categoryIds.length === 0) {
        return [];
      }

      let query = supabase
        .from("products")
        .select("*")
        .in("category_id", categoryIds)
        .order("featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(limit);

      if (featuredOnly) {
        query = query.eq("featured", true);
      }

      const { data } = await query;
      return (data || []) as Product[];
    },
    [],
  );

  const fetchHomepageData = useCallback(async () => {
    setLoadingHomepage(true);

    try {
      const { data: categoryData, error } = await supabase
        .from("categories")
        .select("id, name, image_url, created_at, description")
        .order("name");

      if (error) {
        throw error;
      }

      // Only the store categories (Laptops, Printers & Scanners, Accessories).
      const categoryRecords = ((categoryData || []) as CategoryRecord[]).filter((record) =>
        Boolean(resolveCategory(record.name)),
      );
      const displayCategories = categoryRecords.map((record) => {
        const resolvedCategory = resolveCategory(record.name);
        return {
          description:
            record.description ||
            resolvedCategory?.description ||
            "Browse products in this category.",
          href: getCategoryPath(record.name),
          id: record.id,
          image_url: record.image_url,
          name: record.name,
          slug:
            resolvedCategory?.slug ||
            normalizeCatalogValue(record.name).replace(/\s+/g, "-"),
        };
      });

      setCategories(displayCategories);

      const categoryGroups = categoryRecords.reduce<Record<string, string[]>>(
        (groups, record) => {
          const resolvedCategory = resolveCategory(record.name);
          if (!resolvedCategory) {
            return groups;
          }

          groups[resolvedCategory.slug] = groups[resolvedCategory.slug] || [];
          groups[resolvedCategory.slug].push(record.id);
          return groups;
        },
        {},
      );

      const sections = await Promise.all(
        HOME_SECTION_DEFINITIONS.map(
          async ({
            ctaLabel,
            slug,
            title,
          }: HomepageSectionDefinition): Promise<HomepageSection> => ({
            ctaLabel,
            href: getCategoryPath(slug),
            products: await fetchProductsForCategoryIds(
              categoryGroups[slug] || [],
              12,
            ),
            title,
          }),
        ),
      );

      setHomepageSections(sections);
    } catch (fetchError) {
      console.error("Failed to load homepage data:", fetchError);
      setCategories([]);
      setHomepageSections(
        HOME_SECTION_DEFINITIONS.map((section) => ({
          ctaLabel: section.ctaLabel,
          href: getCategoryPath(section.slug),
          products: [],
          title: section.title,
        })),
      );
    } finally {
      setLoadingHomepage(false);
    }
  }, [fetchProductsForCategoryIds]);

  useEffect(() => {
    fetchHomepageData();

    const channel = supabase
      .channel("homepage-catalog-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        () => {
          fetchHomepageData();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          fetchHomepageData();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchHomepageData]);

  const handleAddToCart = (product: Product) => {
    addItem({
      id: product.id,
      image: product.images?.[0],
      name: product.name,
      price: product.discount_price || product.price,
      quantity: 1,
    });
  };

  const features = [
    {
      description: "Same day delivery Within Nairobi",
      icon: Truck,
      title: "Fast and Reliable Delivery",
    },
    {
      description: "Instant access to Chat",
      icon: Headphones,
      title: "Great Customer Support",
    },
    {
      description: "No fake products with money back guarantee",
      icon: Shield,
      title: "Guaranteed Product Quality",
    },
  ];

  const laptopsSection = homepageSections[0] || {
    ctaLabel: "View all business cards",
    href: getCategoryPath("business-cards"),
    products: [],
    title: "Business Cards",
  };

  const printersSection = homepageSections[1] || {
    ctaLabel: "View All Banners",
    href: getCategoryPath("printers"),
    products: [],
    title: "Banners & Displays",
  };

  const accessoriesSection = homepageSections[2] || {
    ctaLabel: "View all stationery",
    href: getCategoryPath("accessories"),
    products: [],
    title: "Stationery",
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Printing Services in Nairobi Kenya | Business Cards, Banners, Large Format & Branding"
        description="Techify Printers is a printing company in Nairobi, Kenya for business cards, flyers, brochures, large format banners, signage, branded apparel and t-shirts, stickers, vehicle branding, stationery and promotional items. Fast turnaround with same day digital printing. Pay with M-Pesa, order on WhatsApp, delivery to all 47 counties."
        jsonLd={HOME_JSON_LD}
        keywords="printing services Kenya, printing company Nairobi, print shop Nairobi, large format printing Kenya, business cards printing Nairobi, banner printing Kenya, PVC banners Kenya, roll up banners, flyers and brochures printing, digital printing Nairobi, offset printing Kenya, t-shirt printing Nairobi, branded apparel Kenya, screen printing Nairobi, sticker printing Kenya, vehicle branding Kenya, signage Nairobi, 3D signs Kenya, promotional items Kenya, corporate gifts Kenya, letterheads and receipt books, company profile printing, same day printing Nairobi, Techify Printers"
      />
      <Navbar />

      <HeroCarousel />


      <div role="main" className="container mx-auto px-4 py-12">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold md:text-4xl">
            Printing Services in Nairobi, Kenya
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
            Business cards, flyers, banners, signage, branded apparel, stickers and vehicle
            branding with fast turnaround. Pay with M-Pesa.
          </p>
        </header>
        <section className="mb-12">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-3xl font-bold">Shop by Category</h2>
            <Link to="/products">
              <Button variant="link">View All</Button>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {loadingHomepage
              ? Array.from({ length: 6 }).map((_, index) => (
                  <Card
                    key={index}
                    className="mx-auto w-full max-w-[170px] animate-pulse"
                  >
                    <CardContent className="p-0">
                      <div className="aspect-[4/3] rounded-t-lg bg-muted" />
                      <div className="p-3">
                        <div className="mx-auto h-4 w-2/3 rounded bg-muted" />
                      </div>
                    </CardContent>
                  </Card>
                ))
              : categories.map((category) => (
                  <Link
                    key={category.id}
                    to={category.href}
                    className="group mx-auto w-full max-w-[170px]"
                  >
                    <Card className="overflow-hidden transition-all hover:shadow-lg">
                      <CardContent className="p-0">
                        <div className="aspect-[4/3] overflow-hidden bg-muted">
                          <img
                            src={
                              optimizedImage(category.image_url || CATEGORY_PLACEHOLDER_IMAGE, 640)
                            }
                            alt={category.name}
                        onError={imageFallback(category.image_url || CATEGORY_PLACEHOLDER_IMAGE)}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                        <div className="p-3 text-center">
                          <h3 className="line-clamp-2 min-h-[2.5rem] text-xs font-semibold transition-colors group-hover:text-primary sm:text-sm">
                            {category.name}
                          </h3>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
          </div>
          {!loadingHomepage && categories.length === 0 ? (
            <Card className="mt-4 border-dashed">
              <CardContent className="py-8 text-center text-muted-foreground">
                Categories added in the admin dashboard will appear here.
              </CardContent>
            </Card>
          ) : null}
        </section>

        <HomepageProductSection
          {...laptopsSection}
          loading={loadingHomepage}
          onAddToCart={handleAddToCart}
        />

        <DynamicPromoBanner index={0} />

        <HomepageProductSection
          {...printersSection}
          loading={loadingHomepage}
          onAddToCart={handleAddToCart}
        />

        <DynamicPromoBanner index={1} />

        <HomepageProductSection
          {...accessoriesSection}
          loading={loadingHomepage}
          onAddToCart={handleAddToCart}
        />
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group flex items-start gap-4 rounded-lg bg-muted/50 p-6 hover-lift"
            >
              <div className="rounded-full bg-primary/10 p-3 transition-colors group-hover:bg-primary/20">
                <feature.icon className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="mb-1 font-semibold">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <HomeSeoContent />

      <Footer />
    </div>
  );
}
