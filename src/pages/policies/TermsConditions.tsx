import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";

const sections = [
  {
    title: "1. General",
    body: "These terms apply to all visitors, users, and customers of Techify Store Africa. We reserve the right to update these terms at any time without prior notice. Continued use of our platform constitutes acceptance of any changes.",
  },
  {
    title: "2. Products",
    body: "We strive to ensure all product descriptions, images, and specifications are accurate. However, minor variations may occur. Techify Store Africa reserves the right to withdraw or modify any product listing at any time.",
  },
  {
    title: "3. Pricing",
    body: "All prices are listed in the applicable local currency and are subject to change without notice. Promotional prices apply only for the stated period and while stocks last.",
  },
  {
    title: "4. Orders",
    body: "Placing an order on our platform constitutes an offer to purchase. We reserve the right to accept or decline any order, including in cases of pricing errors, stock unavailability, or suspected fraudulent activity.",
  },
  {
    title: "5. Payment",
    body: "Full payment is required before any order is processed or shipped. We do not hold or reserve items without confirmed payment.",
  },
  {
    title: "6. Limitation of Liability",
    body: "Techify Store Africa shall not be liable for any indirect, incidental, or consequential damages arising from the use or inability to use our products or services.",
  },
  {
    title: "7. Intellectual Property",
    body: "All content on this website — including logos, images, and text — is the property of Techify Store Africa and may not be reproduced without written permission.",
  },
  {
    title: "8. Governing Law",
    body: "These terms are governed by the laws applicable in the jurisdiction where Techify Store Africa is registered and operates.",
  },
];

const TermsConditions = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title="Terms & Conditions | Techify Store Africa"
        description="Read the Terms and Conditions governing the use of Techify Store Africa's website, products, and services."
        canonical="/policies/terms-conditions"
      />
      <Navbar />

      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl text-center">
            <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-3">Legal</p>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Terms and Conditions</h1>
            <p className="text-muted-foreground text-sm">Last Updated: April 2026</p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl">
            <p className="text-muted-foreground leading-relaxed mb-10">
              By accessing and using the Techify Store Africa website and services, you agree to be bound by the
              following Terms and Conditions. Please read them carefully before placing an order.
            </p>

            <div className="space-y-8">
              {sections.map((s) => (
                <article key={s.title}>
                  <h2 className="text-xl md:text-2xl font-semibold mb-3 text-foreground">{s.title}</h2>
                  <p className="text-muted-foreground leading-relaxed">{s.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default TermsConditions;
