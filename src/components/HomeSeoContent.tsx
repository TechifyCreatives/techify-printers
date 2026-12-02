import { Link } from "react-router-dom";
import { getNavigationGroupPath } from "@/lib/catalog";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";

// Search phrases Kenyan customers use most for printing services.
// Each one links to a real listing on the site (good for shoppers and for Google).
const POPULAR_SEARCHES: { label: string; to: string }[] = [
  { label: "Business cards in Nairobi", to: getNavigationGroupPath("business-printing") },
  { label: "Banner printing in Kenya", to: getNavigationGroupPath("banners-signage") },
  { label: "Roll up banners", to: "/products?search=" + encodeURIComponent("Roll Up Banner") },
  { label: "Flyers and brochures", to: "/category/flyers" },
  { label: "Poster printing", to: "/category/posters" },
  { label: "Branded t-shirts", to: "/category/t-shirts" },
  { label: "Company branded apparel", to: getNavigationGroupPath("branding-apparel") },
  { label: "Custom printed mugs", to: "/category/mugs-drinkware" },
  { label: "Stickers and vehicle branding", to: "/category/stickers-vehicle-branding" },
  { label: "Signage and sign boards", to: "/category/signage" },
  { label: "Company profiles and booklets", to: "/category/booklets-magazines" },
  { label: "Letterheads and stationery", to: "/category/stationery" },
  { label: "Receipt and invoice books", to: "/products?search=" + encodeURIComponent("Receipt") },
  { label: "Branded pens and gifts", to: "/category/promotional-items" },
  { label: "Photo printing and framing", to: "/category/photo-printing-framing" },
  { label: "Packaging and labels", to: "/category/packaging-labels" },
  { label: "Graphic design services", to: getNavigationGroupPath("design-services") },
  { label: "Election campaign printing", to: getNavigationGroupPath("election-printing") },
];

export const HOME_FAQS: { q: string; a: string }[] = [
  {
    q: "What printing services does Techify Printers offer?",
    a: "Techify Printers handles business cards, flyers, posters, banners, signage, branded apparel and t shirts, mugs and drinkware, stickers and vehicle branding, company stationery, booklets and company profiles, packaging and labels, promotional items, photo printing and framing, graphic design and election printing. Order online or on WhatsApp.",
  },
  {
    q: "How long does printing take?",
    a: "Turnaround depends on the job. Business cards, flyers and document printing are often ready the same day, while large format banners, signage and branded apparel usually take one to three working days. Tell us your deadline on WhatsApp and we will confirm the fastest option.",
  },
  {
    q: "Can you design the artwork or do I send my own?",
    a: "Both. Send us a print ready PDF or your logo and text and our graphic design team will lay it out for you. We share a proof for your approval before we print, so you see exactly what you are getting.",
  },
  {
    q: "Do you deliver printed work outside Nairobi?",
    a: "Yes. We offer same day delivery within Nairobi and deliver to all 47 counties in Kenya, including Mombasa, Kisumu, Nakuru, Eldoret, Thika, Nyeri and Machakos.",
  },
  {
    q: "Can you print in bulk for events, companies and campaigns?",
    a: "Yes. We print at volume for events, corporate branding and political campaigns, including banners, flags, backdrops, branded apparel, posters and promotional items, with pricing that improves as the quantity goes up.",
  },
  {
    q: "How do I pay?",
    a: "Pay with M-Pesa at checkout: you get an STK prompt on your phone and no account is needed. You can also order through WhatsApp and our team will guide you.",
  },
];

export function buildHomeFaqSchema() {
  return {
    "@type": "FAQPage",
    mainEntity: HOME_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
}

export function HomeSeoContent() {
  return (
    <section className="container mx-auto px-4 pb-12">
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <h2 className="mb-3 text-xl font-bold sm:text-2xl">Popular searches</h2>
        <div className="mb-8 flex flex-wrap gap-2">
          {POPULAR_SEARCHES.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className="rounded-full border px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary hover:text-primary sm:text-sm"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <h2 className="mb-3 text-xl font-bold sm:text-2xl">
          Printing services in Nairobi with delivery to all 47 counties
        </h2>
        <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            Techify Printers is a printing company in Nairobi, Kenya. We print{" "}
            <Link to={getNavigationGroupPath("business-printing")} className="font-medium text-primary hover:underline">
              business cards, flyers and stationery
            </Link>
            ,{" "}
            <Link to={getNavigationGroupPath("banners-signage")} className="font-medium text-primary hover:underline">
              banners and signage
            </Link>
            ,{" "}
            <Link to={getNavigationGroupPath("branding-apparel")} className="font-medium text-primary hover:underline">
              branded apparel and promotional items
            </Link>
            ,{" "}
            <Link to={getNavigationGroupPath("design-services")} className="font-medium text-primary hover:underline">
              graphic design
            </Link>{" "}
            and{" "}
            <Link to={getNavigationGroupPath("election-printing")} className="font-medium text-primary hover:underline">
              election campaign printing
            </Link>{" "}
            at fair prices in Kenya.
          </p>
          <p>
            Order business cards, letterheads, receipt books, company profiles and brochures for your office; roll up,
            PVC and teardrop banners, backdrops and sign boards for your shopfront and events; branded t shirts, polos,
            caps, mugs, pens and diaries for your team; and stickers, vehicle branding, packaging and labels for your
            products. For campaigns we print posters, flags, banners and branded apparel at volume.
          </p>
          <p>
            Send us a print ready design or let our team lay out your artwork, and we share a proof before printing. Pay
            with M-Pesa at checkout without creating an account, or{" "}
            <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-[#128C7E] hover:underline">
              order on WhatsApp
            </a>
            . We deliver the same day within Nairobi and countrywide to Mombasa, Kisumu, Nakuru, Eldoret and every other county.
          </p>
        </div>

        <h2 className="mb-3 mt-8 text-xl font-bold sm:text-2xl">Frequently asked questions</h2>
        <div className="divide-y rounded-xl border">
          {HOME_FAQS.map((faq) => (
            <details key={faq.q} className="group px-4 py-3">
              <summary className="cursor-pointer list-none text-sm font-semibold marker:hidden sm:text-base">
                <span className="mr-2 inline-block text-primary transition-transform group-open:rotate-90">›</span>
                {faq.q}
              </summary>
              <p className="mt-2 pl-5 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
