import { Link } from "react-router-dom";
import {
  Facebook,
  Twitter,
  Instagram,
  Youtube,
  Mail,
  Phone,
  MapPin,
} from "lucide-react";
import { getCategoryPath, MAIN_NAV_CATEGORIES } from "@/lib/catalog";
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_LINK } from "@/lib/site";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  return (
    <footer className="bg-background border-t pb-24 md:pb-0">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* About */}
          <div>
            <Link to="/" className="mb-4 inline-flex">
              <BrandLogo imageClassName="h-16 max-w-[17rem]" loading="lazy" />
            </Link>
            <div className="mb-4 space-y-3">
              <p className="text-muted-foreground">
                At Techify Printers, we are passionate about connecting
                people with quality printing and branding. Based in Africa and built
                for Africa.
              </p>
              <p className="text-sm font-semibold text-primary">
                A subsidiary of{" "}
                <a
                  href="https://www.techifycreatives.com/?utm_source=techifyprinters.co.ke&utm_medium=referral&utm_campaign=techify-group"
                  target="_blank"
                  rel="noopener"
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  Techify Creatives Limited
                </a>
              </p>
            </div>
            <div className="flex space-x-4">
              <a
                href="#"
                className="text-muted-foreground hover:text-primary"
                aria-label="Techify on Facebook"
              >
                <Facebook className="h-5 w-5" />
                <span className="sr-only">Facebook</span>
              </a>
              <a
                href="#"
                className="text-muted-foreground hover:text-primary"
                aria-label="Techify on Twitter"
              >
                <Twitter className="h-5 w-5" />
                <span className="sr-only">Twitter</span>
              </a>
              <a
                href="#"
                className="text-muted-foreground hover:text-primary"
                aria-label="Techify on Instagram"
              >
                <Instagram className="h-5 w-5" />
                <span className="sr-only">Instagram</span>
              </a>
              <a
                href="#"
                className="text-muted-foreground hover:text-primary"
                aria-label="Techify on YouTube"
              >
                <Youtube className="h-5 w-5" />
                <span className="sr-only">YouTube</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-lg font-bold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/about-us"
                  className="text-muted-foreground hover:text-primary"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  to="/help"
                  className="text-muted-foreground hover:text-primary"
                >
                  Contact Support
                </Link>
              </li>
              <li>
                <Link
                  to="/policies/terms-conditions"
                  className="text-muted-foreground hover:text-primary"
                >
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link
                  to="/policies/privacy-policy"
                  className="text-muted-foreground hover:text-primary"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/policies/shipping-policy"
                  className="text-muted-foreground hover:text-primary"
                >
                  Shipping Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/policies/return-policy"
                  className="text-muted-foreground hover:text-primary"
                >
                  Return Policy
                </Link>
              </li>
              <li>
                <Link
                  to="/help"
                  className="text-muted-foreground hover:text-primary"
                >
                  Help & Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Product Categories */}
          <div>
            <h3 className="text-lg font-bold mb-4">Product Categories</h3>
            <ul className="space-y-2">
              {MAIN_NAV_CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    to={getCategoryPath(category.slug)}
                    className="text-muted-foreground hover:text-primary"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Information */}
          <div>
            <h3 className="text-lg font-bold mb-4">Contact Us</h3>
            <ul className="space-y-4">
              <li className="flex items-start">
                <MapPin className="h-5 w-5 mr-2 text-primary shrink-0" />
                <span className="text-muted-foreground">
                  Moi Avenue Nairobi & Mombasa.
                </span>
              </li>
              <li className="flex items-center">
                <Phone className="h-5 w-5 mr-2 text-primary" />
                <a
                  href={SUPPORT_PHONE_LINK}
                  className="text-muted-foreground hover:text-primary"
                >
                  {SUPPORT_PHONE_DISPLAY}
                </a>
              </li>
              <li className="flex items-center">
                <Mail className="h-5 w-5 mr-2 text-primary" />
                <a
                  href="mailto:sales@techifyprinters.co.ke"
                  className="text-muted-foreground hover:text-primary"
                >
                  sales@techifyprinters.co.ke
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t mt-12 pt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
          <span className="font-semibold">Techify Group:</span>
          <a
            href="https://www.techifycreatives.com/?utm_source=techifyprinters.co.ke&utm_medium=referral&utm_campaign=techify-group"
            target="_blank"
            rel="noopener"
            className="text-muted-foreground hover:text-primary hover:underline"
          >
            Techify Creatives (design, websites, marketing and IT)
          </a>
          <a
            href="https://www.techifystore.africa/?utm_source=techifyprinters.co.ke&utm_medium=referral&utm_campaign=techify-group"
            target="_blank"
            rel="noopener"
            className="text-muted-foreground hover:text-primary hover:underline"
          >
            Techify Store Africa (laptops, printers and accessories)
          </a>
        </div>

        <div className="border-t mt-6 pt-8 text-center">
          <p className="text-muted-foreground">
            &copy; {new Date().getFullYear()} Techify Printers. All rights
            reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
