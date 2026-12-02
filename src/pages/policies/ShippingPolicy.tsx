import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { SEO } from "@/components/SEO";
import { Link } from "react-router-dom";

const sections: {
  title: string;
  body?: string;
  intro?: string;
  list?: string[];
}[] = [
  {
    title: "1. Payment Before Shipping",
    body: "All orders must be paid in full before they are processed and dispatched. No order will be packed, reserved, or shipped without confirmed payment. This policy ensures order accuracy and protects both the customer and Techify Store Africa.",
  },
  {
    title: "2. Order Processing",
    body: "Once payment is confirmed, orders are typically processed within 1 business day. You will receive a confirmation notification once your order has been dispatched.",
  },
  {
    title: "3. Delivery Timeframes",
    intro: "Delivery times vary depending on your location:",
    list: [
      "Local / Same City: 1 business day",
      "Upcountry / Other Regions: 1-2 business days",
      "Remote Areas: May take longer; our team will advise at the time of order",
    ],
  },
  {
    title: "",
    body: "Techify Store Africa is not responsible for delays caused by courier services, public holidays, or circumstances beyond our control.",
  },
  {
    title: "4. Shipping Fees",
    body: "Charges apply based on location and will be advised upon order confirmation.",
  },
  {
    title: "5. Order Tracking",
    body: "Once your order is dispatched, tracking details will be shared with you via SMS.",
  },
  {
    title: "6. Failed Deliveries",
    body: "If a delivery attempt fails due to an incorrect address or unavailability of the recipient, re-delivery fees may apply.",
  },
];

const ShippingPolicy = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SEO
        title="Shipping Policy | Techify Store Africa"
        description="Learn about Techify Store Africa's shipping policy - payment, processing times, delivery timeframes, fees, tracking and failed deliveries."
        canonical="/policies/shipping-policy"
      />
      <Navbar />

      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12 md:py-16">
          <div className="container mx-auto max-w-4xl px-4 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-primary">
              Policies
            </p>
            <h1 className="mb-3 text-3xl font-bold md:text-4xl">
              Shipping Policy
            </h1>
            <p className="text-muted-foreground">Last Updated: May 2026</p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="container mx-auto max-w-3xl space-y-8 px-4">
            {sections.map((section, index) => (
              <div key={index}>
                {section.title ? (
                  <h2 className="mb-3 text-xl font-semibold md:text-2xl">
                    {section.title}
                  </h2>
                ) : null}
                {section.body ? (
                  <p className="leading-relaxed text-muted-foreground">
                    {section.body}
                  </p>
                ) : null}
                {section.intro ? (
                  <p className="mb-3 leading-relaxed text-muted-foreground">
                    {section.intro}
                  </p>
                ) : null}
                {section.list ? (
                  <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
                    {section.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}

            <div className="border-t pt-6">
              <p className="text-muted-foreground">
                Questions about your delivery? Visit our{" "}
                <Link to="/help" className="text-primary hover:underline">
                  Help & Support
                </Link>{" "}
                page.
              </p>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default ShippingPolicy;
