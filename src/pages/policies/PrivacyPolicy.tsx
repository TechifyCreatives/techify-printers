import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Link } from "react-router-dom";

const sections: { title: string; body?: string; list?: string[]; footer?: React.ReactNode }[] = [
  {
    title: "1. Information We Collect",
    list: [
      "Personal details: name, email address, phone number, and delivery address when you place an order or create an account",
      "Payment information (processed securely — we do not store card details)",
      "Device and browsing data for website analytics and improvement",
    ],
  },
  {
    title: "2. How We Use Your Information",
    list: [
      "To process and fulfill your orders",
      "To communicate order updates, receipts, and delivery notifications",
      "To respond to customer service inquiries",
      "To improve our website and product offerings",
      "To send promotional updates (only if you have opted in)",
    ],
  },
  {
    title: "3. Sharing of Information",
    body: "We do not sell, rent, or trade your personal information to third parties. We may share limited data with trusted service providers (such as delivery partners or payment processors) solely to fulfill your order.",
  },
  {
    title: "4. Data Security",
    body: "We take reasonable technical and organizational measures to protect your personal data from unauthorized access, loss, or misuse.",
  },
  {
    title: "5. Your Rights",
    body: "You have the right to access, correct, or request deletion of your personal data at any time by contacting us directly.",
  },
  {
    title: "6. Cookies",
    body: "Our website uses cookies to enhance your browsing experience. You may adjust cookie settings in your browser at any time.",
  },
];

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title="Privacy Policy | Techify Store Africa"
        description="Learn how Techify Store Africa collects, uses, and protects your personal information."
        canonical="/policies/privacy-policy"
      />
      <Navbar />

      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl text-center">
            <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-3">Legal</p>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Privacy Policy</h1>
            <p className="text-muted-foreground text-sm">Last Updated: April 2026</p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl">
            <p className="text-muted-foreground leading-relaxed mb-10">
              Your privacy matters to us. This policy explains what information we collect, how we use it,
              and how we protect it.
            </p>

            <div className="space-y-8">
              {sections.map((s) => (
                <article key={s.title}>
                  <h2 className="text-xl md:text-2xl font-semibold mb-3 text-foreground">{s.title}</h2>
                  {s.body && <p className="text-muted-foreground leading-relaxed">{s.body}</p>}
                  {s.list && (
                    <ul className="list-disc pl-6 space-y-2 text-muted-foreground leading-relaxed">
                      {s.list.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}

              <article>
                <h2 className="text-xl md:text-2xl font-semibold mb-3 text-foreground">7. Contact</h2>
                <p className="text-muted-foreground leading-relaxed">
                  For any privacy-related concerns, please reach out to us via our{" "}
                  <Link to="/help" className="text-primary hover:underline">
                    Help &amp; Support
                  </Link>{" "}
                  page.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default PrivacyPolicy;
