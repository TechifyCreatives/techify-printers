import { Link } from "react-router-dom";
import { getNavigationGroupPath } from "@/lib/catalog";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";

// Search phrases Kenyan shoppers use most for laptops, printers and accessories.
// Each one links to a real listing on the site (good for shoppers and for Google).
const POPULAR_SEARCHES: { label: string; to: string }[] = [
  { label: "Refurbished laptops in Kenya", to: getNavigationGroupPath("refurbished-laptops") },
  { label: "Ex-UK laptops", to: "/products?search=" + encodeURIComponent("EliteBook") },
  { label: "HP EliteBook price in Kenya", to: "/products?search=" + encodeURIComponent("HP EliteBook") },
  { label: "Lenovo ThinkPad price in Kenya", to: "/products?search=" + encodeURIComponent("ThinkPad") },
  { label: "Dell Latitude price in Kenya", to: "/products?search=" + encodeURIComponent("Dell Latitude") },
  { label: "HP ProBook price in Kenya", to: "/products?search=" + encodeURIComponent("ProBook") },
  { label: "MacBook price in Kenya", to: "/products?search=" + encodeURIComponent("MacBook") },
  { label: "Laptops under 20,000", to: "/products?maxPrice=20000" },
  { label: "Laptops under 40,000", to: "/products?maxPrice=40000" },
  { label: "New laptops in Kenya", to: getNavigationGroupPath("new-laptops") },
  { label: "Gaming laptops in Kenya", to: getNavigationGroupPath("gaming-laptops") },
  { label: "Epson EcoTank printers", to: "/products?search=" + encodeURIComponent("Epson") },
  { label: "HP LaserJet printers", to: "/products?search=" + encodeURIComponent("LaserJet") },
  { label: "Printers and scanners in Kenya", to: getNavigationGroupPath("printers-scanners") },
  { label: "SSD price in Kenya", to: "/products?search=" + encodeURIComponent("SSD") },
  { label: "Laptop chargers", to: "/products?search=" + encodeURIComponent("charger") },
  { label: "Wireless keyboard and mouse", to: "/products?search=" + encodeURIComponent("keyboard") },
  { label: "Computer accessories in Kenya", to: getNavigationGroupPath("accessories") },
];

export const HOME_FAQS: { q: string; a: string }[] = [
  {
    q: "Where can I buy a genuine refurbished laptop in Kenya?",
    a: "Techify Store Africa sells tested ex-UK refurbished laptops from HP (EliteBook, ProBook), Lenovo (ThinkPad, IdeaPad) and Dell (Latitude). Order online at techifystore.africa or on WhatsApp and we deliver anywhere in Kenya.",
  },
  {
    q: "What is the price of a refurbished laptop in Kenya?",
    a: "Prices depend on the model, processor, RAM and storage. Use Shop by budget on our site (Under 20k, 20k to 40k, 40k to 60k, 60k to 100k and Over 100k) to see every laptop that fits what you want to spend, with the price shown in Kenya shillings.",
  },
  {
    q: "Do refurbished laptops come with a warranty?",
    a: "Yes. Every refurbished laptop is tested before dispatch and comes with a warranty. Ask us on WhatsApp if you want the warranty terms for a specific model.",
  },
  {
    q: "Is it better to buy a refurbished or a new laptop?",
    a: "A refurbished business laptop such as an HP EliteBook or Lenovo ThinkPad gives you a strong, durable machine for less money. A new laptop gives you the latest hardware and a full manufacturer warranty. Students and offices on a budget usually choose refurbished, gamers and designers often choose new or gaming laptops.",
  },
  {
    q: "Do you deliver laptops and printers outside Nairobi?",
    a: "Yes. We offer same day delivery within Nairobi and deliver to all 47 counties in Kenya, including Mombasa, Kisumu, Nakuru, Eldoret, Thika, Nyeri and Machakos.",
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
          Laptop shop in Nairobi with delivery to all 47 counties
        </h2>
        <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <p>
            Techify Store Africa is an online laptop shop in Nairobi, Kenya. We sell{" "}
            <Link to={getNavigationGroupPath("refurbished-laptops")} className="font-medium text-primary hover:underline">
              refurbished ex-UK laptops
            </Link>
            ,{" "}
            <Link to={getNavigationGroupPath("new-laptops")} className="font-medium text-primary hover:underline">
              brand new laptops
            </Link>
            ,{" "}
            <Link to={getNavigationGroupPath("gaming-laptops")} className="font-medium text-primary hover:underline">
              gaming laptops
            </Link>
            ,{" "}
            <Link to={getNavigationGroupPath("printers-scanners")} className="font-medium text-primary hover:underline">
              printers and scanners
            </Link>{" "}
            and{" "}
            <Link to={getNavigationGroupPath("accessories")} className="font-medium text-primary hover:underline">
              computer accessories
            </Link>{" "}
            at fair laptop prices in Kenya.
          </p>
          <p>
            Choose from business laptops like the HP EliteBook, HP ProBook, Lenovo ThinkPad and Dell Latitude,
            student laptops for every budget, MacBooks, and gaming laptops from HP Omen, ASUS ROG and Lenovo Legion.
            For home and office printing we stock Epson EcoTank ink tank printers, HP LaserJet and Canon printers,
            plus SSDs, RAM, laptop chargers, batteries, keyboards, mice and networking gear.
          </p>
          <p>
            Every refurbished laptop is tested and comes with a warranty. Pay with M-Pesa at checkout without creating
            an account, or{" "}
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
