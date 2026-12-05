import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Link } from "react-router-dom";

const sections: { title: string; body?: string; intro?: string; list?: string[] }[] = [
  {
    title: "1. Eligibility for Returns",
    intro: "Returns are accepted under the following conditions:",
    list: [
      "The item is defective, damaged, or significantly different from what was described",
      "The return request is made within 7 days of delivery",
      "The item is in its original condition, unused (where applicable), and in its original packaging",
    ],
  },
  {
    title: "2. Non-Returnable Items",
    intro: "The following cannot be returned:",
    list: [
      "Items damaged due to misuse, accidents, or unauthorized repairs",
      "Custom or personalised printed items produced from your approved artwork or proof",
      "Items returned after the 7-day window without prior authorization",
    ],
  },
  {
    title: "3. Return Process",
    intro: "To initiate a return:",
    list: [
      "Contact our support team within 7 days of receiving your order",
      "Provide your order number, a description of the issue, and photos where relevant",
      "Our team will review your request and advise on the next steps",
      "Approved returns must be shipped back in secure packaging",
    ],
  },
  {
    title: "4. Reprints for Print Errors",
    body: "If a printed item arrives faulty or does not match the proof you approved because of an error on our side, we will reprint it at no extra cost. Please report the issue within 7 days with clear photos.",
  },
  {
    title: "5. Refunds",
    body: "Once a return is received and inspected, refunds are processed within 5–7 business days back to the original payment method.",
  },
];

const ReturnPolicy = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title="Return Policy | Techify Printers"
        description="Read Techify Printers's Return Policy covering eligibility, return process, repairs, and refunds."
        canonical="/policies/return-policy"
      />
      <Navbar />

      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl text-center">
            <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-3">Legal</p>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">Return Policy</h1>
            <p className="text-muted-foreground text-sm">Last Updated: April 2026</p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl">
            <p className="text-muted-foreground leading-relaxed mb-10">
              We want you to be completely satisfied with your purchase. If something is not right,
              we are here to help.
            </p>

            <div className="space-y-8">
              {sections.map((s) => (
                <article key={s.title}>
                  <h2 className="text-xl md:text-2xl font-semibold mb-3 text-foreground">{s.title}</h2>
                  {s.intro && <p className="text-muted-foreground leading-relaxed mb-3">{s.intro}</p>}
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

              <article className="pt-4 border-t">
                <p className="text-muted-foreground leading-relaxed">
                  Need to start a return? Visit our{" "}
                  <Link to="/help" className="text-primary hover:underline">
                    Help &amp; Support
                  </Link>{" "}
                  page to get in touch with our team.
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

export default ReturnPolicy;
