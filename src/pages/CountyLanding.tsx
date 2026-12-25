import { imageFallback, optimizedImage } from "@/lib/image";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ShoppingCart, Truck, ShieldCheck, Smartphone, MapPin } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { WhatsAppOrderButton } from "@/components/WhatsAppOrderButton";
import { useCart } from "@/hooks/useCart";
import { loadStoreCatalog } from "@/lib/search";
import { NAVIGATION_MENU_GROUPS, getNavigationGroupPath, resolveCategory } from "@/lib/catalog";
import { KENYA_COUNTIES, findCounty } from "@/lib/counties";
import { buildBreadcrumbSchema } from "@/lib/seo";

type CatalogProduct = {
  id: string;
  name: string;
  price: number;
  discount_price?: number | null;
  images?: string[] | null;
  stock?: number | null;
  brand?: string | null;
  categoryName?: string | null;
};

const BASE_URL = "https://www.techifyprinters.co.ke";

export default function CountyLanding() {
  const { county: countySlug } = useParams();
  const county = findCounty(countySlug);
  const addItem = useCart((state) => state.addItem);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadStoreCatalog()
      .then((catalog) => {
        if (!active) return;
        setProducts((catalog as unknown as CatalogProduct[]).filter((product) => (product.stock ?? 1) > 0));
      })
      .catch(() => setProducts([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const sections = useMemo(
    () =>
      NAVIGATION_MENU_GROUPS.map((group) => ({
        group,
        items: products
          .filter((product) => {
            const category = resolveCategory(product.categoryName);
            return category ? group.categorySlugs.includes(category.slug) : false;
          })
          .slice(0, 4),
      })).filter((section) => section.items.length > 0),
    [products],
  );

  const name = county?.name ?? "Kenya";
  const title = `Printing, Printers & Accessories in ${name}`;
  const description = `Buy business cards, banners, flyers, signage and branding and promotional items in ${name}${
    county ? ` (${county.towns})` : ""
  }. Pay with M-Pesa, order on WhatsApp, fast delivery to ${name} from Techify Printers.`;

  const jsonLd = [
    buildBreadcrumbSchema([
      { name: "Home", url: `${BASE_URL}/` },
      { name: `Printing in ${name}`, url: `${BASE_URL}/printing-in/${county?.slug ?? ""}` },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Store",
      name: "Techify Printers",
      url: BASE_URL,
      telephone: "+254722168507",
      paymentAccepted: "M-Pesa, Cash",
      currenciesAccepted: "KES",
      areaServed: { "@type": "AdministrativeArea", name: `${name} County, Kenya` },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: `Do you deliver printing to ${name}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `Yes. Techify Printers delivers printing to ${name}${
              county ? `, including ${county.towns}` : ""
            }. Orders are dispatched the same or next working day.`,
          },
        },
        {
          "@type": "Question",
          name: `How do I pay for printing delivered to ${name}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: "Pay securely with M-Pesa at checkout (you get an STK prompt on your phone), or order on WhatsApp and our team will guide you.",
          },
        },
        {
          "@type": "Question",
          name: "What if there is a misprint on my order?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. We share a proof for your approval and reprint at no charge if we make an error.",
          },
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={title}
        description={description}
        keywords={`printing ${name}, printed work ${name}, buy print ${name}, printers ${name}, promotional items ${name}, print shop ${name}`}
        canonical={`${BASE_URL}/printing-in/${county?.slug ?? ""}`}
        jsonLd={jsonLd}
        noIndex={!county}
      />
      <Navbar />

      <main className="container mx-auto px-4 py-8">
        <nav className="mb-4 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link> / <span>Printing in {name}</span>
        </nav>

        <section className="mb-8 rounded-2xl border bg-card p-6 md:p-8">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
            <MapPin className="h-4 w-4" /> Delivering to {name}
          </p>
          <h1 className="mb-3 text-3xl font-bold md:text-4xl">{title}</h1>
          <p className="max-w-3xl text-muted-foreground">{description}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3 text-sm">
              <Truck className="h-5 w-5 text-primary" /> Delivery to {name}
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3 text-sm">
              <Smartphone className="h-5 w-5 text-primary" /> Pay with M-Pesa
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3 text-sm">
              <ShieldCheck className="h-5 w-5 text-primary" /> Tested, with quality guarantee
            </div>
          </div>
        </section>

        {loading ? (
          <p className="text-muted-foreground">Loading products...</p>
        ) : (
          sections.map(({ group, items }) => (
            <section key={group.id} className="mb-10">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h2 className="text-2xl font-bold">
                  {group.name} in {name}
                </h2>
                <Link to={getNavigationGroupPath(group.id)}>
                  <Button variant="outline" size="sm">View all</Button>
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {items.map((product) => {
                  const price = product.discount_price || product.price;
                  return (
                    <div key={product.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
                      <Link to={`/products/${product.id}`} className="block aspect-square bg-muted">
                        {product.images?.[0] ? (
                          <img
                            src={optimizedImage(product.images[0], 480)}
                onError={imageFallback(product.images[0])}
                            alt={product.name}
                            loading="lazy"
                            className="h-full w-full object-contain p-2"
                          />
                        ) : null}
                      </Link>
                      <div className="flex flex-1 flex-col gap-2 p-3">
                        <Link to={`/products/${product.id}`} className="line-clamp-2 text-sm font-semibold hover:text-primary">
                          {product.name}
                        </Link>
                        <p className="text-lg font-bold text-primary">KSh {Number(price).toLocaleString()}</p>
                        <div className="mt-auto flex items-center gap-2">
                          <Button
                            size="sm"
                            className="flex-1"
                            onClick={() =>
                              addItem({ id: product.id, name: product.name, price, image: product.images?.[0] })
                            }
                          >
                            <ShoppingCart className="mr-1 h-4 w-4" /> Add
                          </Button>
                          <WhatsAppOrderButton
                            variant="icon"
                            className="h-9 w-9"
                            item={{ id: product.id, name: product.name, price }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}

        <section className="mt-12 rounded-2xl border bg-card p-6">
          <h2 className="mb-2 text-xl font-bold">We deliver to all 47 counties</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Order online or on WhatsApp and we deliver anywhere in Kenya.
          </p>
          <div className="flex flex-wrap gap-2">
            {KENYA_COUNTIES.map((item) => (
              <Link
                key={item.slug}
                to={`/printing-in/${item.slug}`}
                className={
                  "rounded-full border px-3 py-1 text-xs transition-colors hover:border-primary hover:text-primary " +
                  (item.slug === county?.slug ? "border-primary bg-primary text-primary-foreground" : "")
                }
              >
                {item.name}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
