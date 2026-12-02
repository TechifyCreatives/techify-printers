import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Mail, Phone, Clock } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/site";

const channels = [
  {
    icon: Mail,
    label: "Email",
    value: "sales@techifyprinters.co.ke",
    href: "mailto:sales@techifyprinters.co.ke",
  },
  {
    icon: Phone,
    label: "Phone / WhatsApp",
    value: SUPPORT_PHONE_DISPLAY,
    href: SUPPORT_WHATSAPP_URL,
  },
  {
    icon: Clock,
    label: "Working Hours",
    value: "Monday – Saturday, 8:00 AM – 5:00 PM",
  },
];

const faqs = [
  {
    q: "Do I have to pay before my order is delivered?",
    a: "Yes. All payments must be completed before your order is processed and shipped. This ensures your order is confirmed and dispatched without delay.",
  },
  {
    q: "How do I know my payment went through?",
    a: "You will receive a confirmation message via email or SMS once your payment is received and your order is being processed.",
  },
  {
    q: "Can I cancel my order after paying?",
    a: "Cancellations may be accepted if the order has not yet been dispatched. Contact us as soon as possible. Once an item has shipped, our return policy will apply.",
  },
  {
    q: "Do you help with design?",
    a: "Yes. Our in house design team can create or finish your artwork before printing. Send us your text and logo and we will prepare a proof for your approval, or WhatsApp us for a quote.",
  },
  {
    q: "What if my product arrives damaged?",
    a: "Please take photos immediately and contact our support team within 7 days of delivery. We will resolve the issue as quickly as possible.",
  },
  {
    q: "What if there is a misprint?",
    a: "We always share a proof for your approval before printing. If we make a printing error on our side, we reprint your job at no charge. For further clarification, contact our support team.",
  },
];

const Help = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title="Help & Support | Techify Printers"
        description="Get in touch with Techify Printers. Find answers to FAQs about payments, orders, artwork, printing and delivery."
        canonical="/help"
      />
      <Navbar />

      <main className="flex-1">
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-4xl text-center">
            <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-3">Support</p>
            <h1 className="text-3xl md:text-4xl font-bold mb-3">We Are Here to Help</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              At Techify Printers, we believe great service does not end at checkout. Whether you have
              a question before buying, need help tracking your order, or require technical support — our
              team is ready to assist.
            </p>
          </div>
        </section>

        <section className="py-12 md:py-16">
          <div className="container mx-auto px-4 max-w-5xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-6 text-center">How to Reach Us</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-14">
              {channels.map(({ icon: Icon, label, value, href }) => {
                const content = (
                  <div className="h-full p-6 rounded-xl border bg-card hover:shadow-md transition-shadow text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-4">
                      <Icon className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-muted-foreground mb-1">{label}</p>
                    <p className="text-foreground font-medium break-words">{value}</p>
                  </div>
                );
                return href ? (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer">
                    {content}
                  </a>
                ) : (
                  <div key={label}>{content}</div>
                );
              })}
            </div>

            <div className="max-w-3xl mx-auto">
              <h2 className="text-2xl md:text-3xl font-bold mb-6 text-center">
                Frequently Asked Questions
              </h2>
              <Accordion type="single" collapsible className="w-full">
                {faqs.map((item, idx) => (
                  <AccordionItem key={item.q} value={`item-${idx}`}>
                    <AccordionTrigger className="text-left">{item.q}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground leading-relaxed">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Help;
