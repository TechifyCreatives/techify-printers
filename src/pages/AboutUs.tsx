import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { CheckCircle2, ShieldCheck, Truck, Wrench, Headphones, BadgeDollarSign } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const promises = [
  { icon: ShieldCheck, title: "Quality Products", desc: "Carefully sourced and verified for authenticity." },
  { icon: BadgeDollarSign, title: "Transparent Pricing", desc: "Fair prices with no hidden costs." },
  { icon: Truck, title: "Fast Delivery", desc: "Reliable delivery straight to your doorstep." },
  { icon: Wrench, title: "Professional Repairs", desc: "Skilled technicians handling every device." },
  { icon: Headphones, title: "Friendly Support", desc: "Helpful service every step of the way." },
];

const AboutUs = () => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO
        title="About Us | Techify Store Africa"
        description="Techify Store Africa sells refurbished and new laptops, gaming laptops, printers, computer accessories and professional repair services, with delivery across Kenya."
        canonical="/about-us"
      />
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-16 md:py-24">
          <div className="container mx-auto px-4 text-center max-w-4xl">
            <p className="text-sm font-semibold text-primary uppercase tracking-wider mb-3">About Us</p>
            <h1 className="text-3xl md:text-5xl font-bold mb-6 text-foreground">
              Welcome to Techify Store Africa
            </h1>
            <p className="text-base md:text-lg text-muted-foreground leading-relaxed">
              At Techify Store Africa, we are passionate about connecting people with technology that works.
              Based in Africa and built for Africa, we are your trusted destination for quality IT products —
              from refurbished and new laptops to gaming laptops, printers, computer accessories and professional repair solutions.
            </p>
          </div>
        </section>

        {/* Story */}
        <section className="py-16">
          <div className="container mx-auto px-4 max-w-4xl space-y-6 text-muted-foreground leading-relaxed">
            <p>
              We understand that technology is no longer a luxury — it is the backbone of business, education,
              communication, and everyday life. That is why we are committed to offering genuine, reliable
              products at competitive prices, backed by honest service you can count on.
            </p>
            <p>
              Whether you are a student setting up your first laptop, a business upgrading its workstations,
              or someone in need of a fast and professional device repair, Techify Store Africa is here to
              make that journey seamless.
            </p>
          </div>
        </section>

        {/* Promise */}
        <section className="py-16 bg-muted/40">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="text-center mb-12">
              <h2 className="text-2xl md:text-4xl font-bold mb-3">Our Promise to You</h2>
              <p className="text-muted-foreground">What you can always expect when you shop with us.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {promises.map(({ icon: Icon, title, desc }) => (
                <Card key={title} className="border-border/60 hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-4">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      {title}
                    </h3>
                    <p className="text-muted-foreground text-sm">{desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Closing */}
        <section className="py-16">
          <div className="container mx-auto px-4 text-center max-w-3xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-4">More than a store — your technology partner.</h2>
            <p className="text-muted-foreground">
              From the first click to long after delivery, we are here to support your tech journey across Africa.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default AboutUs;
