import { Heart, Menu, ShoppingCart, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import type { User as AuthUser } from "@supabase/supabase-js";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/useCart";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  getNavigationGroupPath,
  NAVIGATION_MENU_GROUPS,
  resolveCategory,
  resolveNavigationGroup,
} from "@/lib/catalog";
import { BrandLogo } from "./BrandLogo";
import { HScroll } from "./HScroll";
import { SmartSearch } from "./SmartSearch";
import { ThemeToggle } from "./ThemeToggle";

export const Navbar = () => {
  const { announcement } = useAnnouncement();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const { items } = useCart();
  const location = useLocation();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  const cartItemsCount = items.reduce((sum, item) => sum + item.quantity, 0);

  // Which main menu item is active (group page or legacy /category/:slug page).
  const params = new URLSearchParams(location.search);
  const activeGroupId = (() => {
    const group = resolveNavigationGroup(params.get("group"));
    if (group) return group.id;
    const slugMatch = location.pathname.match(/^\/category\/([^/]+)/);
    const category = resolveCategory(slugMatch?.[1] || params.get("category"));
    if (!category) return null;
    return NAVIGATION_MENU_GROUPS.find((item) => item.categorySlugs.includes(category.slug))?.id ?? null;
  })();

  return (
    <nav className="sticky top-0 z-50 border-b bg-background shadow-sm">
      {announcement && (
        <div className="bg-primary px-4 py-2 text-center text-xs font-medium text-primary-foreground sm:text-sm">
          {announcement.url ? (
            <a
              href={announcement.url}
              className="hover:underline focus:underline focus:outline-none"
              target={announcement.url.startsWith("http") ? "_blank" : undefined}
              rel={announcement.url.startsWith("http") ? "noopener noreferrer" : undefined}
            >
              {announcement.text}
            </a>
          ) : (
            announcement.text
          )}
        </div>
      )}

      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between gap-2 py-3 sm:gap-4 md:py-4">
          <div className="flex max-w-[15rem] flex-shrink-0 flex-col sm:max-w-none">
            <Link to="/" className="flex items-center gap-2">
              <BrandLogo imageClassName="h-12 max-w-[12.5rem] sm:h-14 sm:max-w-[15rem] lg:h-16 lg:max-w-[17rem]" />
            </Link>
            <a
              href="https://www.techifycreatives.com/?utm_source=techifyprinters.co.ke&utm_medium=referral&utm_campaign=techify-group"
              target="_blank"
              rel="noopener"
              className="mt-1 hidden text-[9px] font-medium uppercase tracking-[0.16em] text-muted-foreground hover:text-primary hover:underline sm:block"
            >
              A subsidiary of Techify Creatives Limited
            </a>
          </div>

          <SmartSearch className="hidden max-w-xl flex-1 md:block" />

          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />

            <Button variant="ghost" size="icon" asChild>
              <Link to="/wishlist" aria-label="Wishlist">
                <Heart className="h-5 w-5" />
              </Link>
            </Button>

            <Button variant="ghost" size="icon" asChild>
              <Link to={user ? "/profile" : "/auth"} aria-label="Account">
                <User className="h-5 w-5" />
              </Link>
            </Button>

            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link to="/cart" aria-label="Cart">
                <ShoppingCart className="h-5 w-5" />
                {cartItemsCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                    {cartItemsCount}
                  </span>
                ) : null}
              </Link>
            </Button>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 md:hidden">
            <ThemeToggle />

            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link to="/cart" aria-label="Cart">
                <ShoppingCart className="h-5 w-5" />
                {cartItemsCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
                    {cartItemsCount}
                  </span>
                ) : null}
              </Link>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen((currentValue) => !currentValue)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Search is always visible on mobile */}
        <div className="pb-3 md:hidden">
          <SmartSearch placeholder="Search products and brands" />
        </div>
      </div>

      {/* Main menu: each item opens its category page with brand filters on top */}
      <div className="border-t border-border/60">
        <div className="container mx-auto px-4">
          <HScroll innerClassName="items-center gap-1.5 py-2 pr-10 md:pr-0" ariaLabel="Main menu">
            {NAVIGATION_MENU_GROUPS.map((group) => {
              const isActive = activeGroupId === group.id;
              return (
                <Link
                  key={group.id}
                  to={getNavigationGroupPath(group.id)}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors md:rounded-md md:border-transparent",
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-foreground hover:bg-muted hover:text-primary",
                  )}
                  aria-current={isActive ? "page" : undefined}
                >
                  {group.name}
                </Link>
              );
            })}
          </HScroll>
        </div>
      </div>

      {mobileMenuOpen ? (
        <div className="border-t bg-background md:hidden">
          <div className="container mx-auto space-y-2 px-4 py-4">
            {NAVIGATION_MENU_GROUPS.map((group) => (
              <Link
                key={group.id}
                to={getNavigationGroupPath(group.id)}
                className="block rounded-xl border border-border/70 px-4 py-3 font-semibold hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                onClick={() => setMobileMenuOpen(false)}
              >
                {group.name}
              </Link>
            ))}
            <Link
              to="/wishlist"
              className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-accent"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Heart className="h-5 w-5" />
              <span className="font-medium">Wishlist</span>
            </Link>
            <Link
              to={user ? "/profile" : "/auth"}
              className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-accent"
              onClick={() => setMobileMenuOpen(false)}
            >
              <User className="h-5 w-5" />
              <span className="font-medium">{user ? "Profile" : "Sign In"}</span>
            </Link>
          </div>
        </div>
      ) : null}
    </nav>
  );
};
