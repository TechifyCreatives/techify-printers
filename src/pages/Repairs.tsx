import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { RepairBookingForm } from "@/components/RepairBookingForm";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import {
  Laptop,
  Printer,
  HardDrive,
  Wrench,
  ShieldCheck,
  Clock,
  Sparkles,
  PhoneCall,
  Mail,
  CheckCircle2,
} from "lucide-react";

const services = [
  {
    icon: Laptop,
    title: "Laptop Repairs",
    desc: "Screen replacements, keyboard fixes, battery swaps, motherboard diagnostics, OS reinstalls and performance tune-ups.",
  },
  {
    icon: Printer,
    title: "Printer Repairs",
    desc: "Epson, HP, Canon, Brother and Kyocera printers: paper jams, print head cleaning, ink system flushing and setup.",
  },
  {
    icon: HardDrive,
    title: "Upgrades & Parts",
    desc: "RAM and SSD upgrades, replacement batteries, chargers and keyboards, plus data transfer to your new drive.",
  },
  {
    icon: Wrench,
    title: "Setup & Software",
    desc: "Windows installs, virus removal, Microsoft Office setup and Wi-Fi printer setup on your laptop.",
  },
];

const steps = [
  {
    n: "01",
    title: "Reach Out",
    desc: "Send us a message via WhatsApp, email, or our Help page describing the issue.",
  },
  {
    n: "02",
    title: "Free Diagnosis",
    desc: "Bring in your device and our technicians will run a no-obligation diagnostic check.",
  },
  {
    n: "03",
    title: "Transparent Quote",
    desc: "We share the cost and timeline upfront. No hidden fees, no surprises.",
  },
  {
    n: "04",
    title: "Expert Repair",
    desc: "Our certified technicians fix your device using genuine parts wherever possible.",
  },
  {
    n: "05",
    title: "Quality Check & Pickup",
    desc: "Every repair is tested before handover — and backed by a service warranty.",
  },
];

const guarantees = [
  { icon: ShieldCheck, title: "Service Warranty", desc: "Repairs are backed by a workmanship guarantee for your peace of mind." },
  { icon: Clock, title: "Fast Turnaround", desc: "Most common repairs are completed within 24–48 hours." },
  { icon: Sparkles, title: "Genuine Parts", desc: "We use original or high-grade replacement parts — never knock-offs." },
  { icon: CheckCircle2, title: "Certified Technicians", desc: "Trained pros with years of experience across all major brands." },
];

const Repairs = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title="Repair Services | Techify Store Africa"
        description="Laptop and printer repairs in Kenya: screen and battery replacements, RAM and SSD upgrades and printer servicing. Genuine parts, fast turnaround and a service warranty."
        canonical="/repairs"
      />
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16 md:py-24">
          <div className="container mx-auto px-4 max-w-5xl text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider mb-5">
              <Wrench className="w-3.5 h-3.5" />
              Repair Services
            </div>
            <h1 className="text-3xl md:text-5xl font-bold mb-4 leading-tight">
              Broken? Slow? Cracked? <br className="hidden md:block" />
              <span className="text-primary">We bring it back to life.</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto text-base md:text-lg mb-8">
              From shattered screens to dead batteries and stubborn software — Techify Store Africa's
              certified technicians repair laptops and printers with care, speed, and genuine parts.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="rounded-full">
                <a href="#book-repair">
                  <Wrench className="w-4 h-4" />
                  Book a Repair
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  <PhoneCall className="w-4 h-4" />
                  WhatsApp Us
                </a>
              </Button>
            </div>
          </div>
        </section>

        {/* Booking form */}
        <section id="book-repair" className="py-14 md:py-20 bg-muted/30 scroll-mt-20">
          <div className="container mx-auto px-4 max-w-3xl">
            <div className="text-center mb-8">
              <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-2">Book a Repair</p>
              <h2 className="text-2xl md:text-3xl font-bold mb-3">Tell us what's wrong</h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Fill in the form and our technicians will reach out shortly with a free diagnosis and quote.
              </p>
            </div>
            <RepairBookingForm />
          </div>
        </section>

        {/* What we fix */}
        <section className="py-14 md:py-20">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="text-center mb-10">
              <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-2">What We Fix</p>
              <h2 className="text-2xl md:text-3xl font-bold">Repairs for your laptops and printers</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {services.map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="p-6 rounded-xl border bg-card hover:shadow-lg hover:-translate-y-1 transition-all"
                >
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-4">
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-semibold mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Process */}
        <section className="py-14 md:py-20 bg-muted/30">
          <div className="container mx-auto px-4 max-w-5xl">
            <div className="text-center mb-12">
              <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-2">How It Works</p>
              <h2 className="text-2xl md:text-3xl font-bold">A simple, transparent process</h2>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
              {steps.map((s) => (
                <div key={s.n} className="p-5 rounded-xl bg-card border relative">
                  <div className="text-3xl font-bold text-primary/20 mb-2">{s.n}</div>
                  <h3 className="font-semibold mb-1.5">{s.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Guarantees */}
        <section className="py-14 md:py-20">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="text-center mb-10">
              <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-2">Why Choose Us</p>
              <h2 className="text-2xl md:text-3xl font-bold">Repairs you can trust</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {guarantees.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="text-center p-6 rounded-xl border bg-card">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary mb-4">
                    <Icon className="w-7 h-7" />
                  </div>
                  <h3 className="font-semibold mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-14 md:py-20">
          <div className="container mx-auto px-4 max-w-4xl">
            <div className="rounded-2xl bg-gradient-to-r from-primary to-primary/80 text-primary-foreground p-8 md:p-12 text-center shadow-xl">
              <h2 className="text-2xl md:text-3xl font-bold mb-3">Ready to revive your device?</h2>
              <p className="opacity-90 mb-6 max-w-xl mx-auto">
                Talk to our team today for a free diagnosis and a no-obligation quote. We'll have you back
                up and running in no time.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild size="lg" variant="secondary" className="rounded-full">
                  <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                    Chat on WhatsApp
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-full bg-transparent border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                  <Link to="/help">Visit Help Center</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Repairs;
