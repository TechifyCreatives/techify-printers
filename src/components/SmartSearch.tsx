import { imageFallback, optimizedImage } from "@/lib/image";
import { Loader2, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getNavigationGroupPath, NAVIGATION_MENU_GROUPS, resolveCategory } from "@/lib/catalog";
import { loadStoreCatalog, searchProducts, type SearchableProduct } from "@/lib/search";
import { logSearch } from "@/lib/searchLog";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";

type SmartSearchProps = {
  className?: string;
  placeholder?: string;
};

const MAX_SUGGESTIONS = 6;

export function SmartSearch({
  className,
  placeholder = "Search business cards, banners, t-shirts, signage...",
}: SmartSearchProps) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<SearchableProduct[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const submittedRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Keep the box in sync with the current search on the results page.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setValue(location.pathname === "/products" ? params.get("search") || "" : "");
    setOpen(false);
  }, [location.pathname, location.search]);

  const ensureCatalog = () => {
    if (catalog || loading) return;
    setLoading(true);
    loadStoreCatalog()
      .then(setCatalog)
      .catch(() => setCatalog([]))
      .finally(() => setLoading(false));
  };

  const trimmed = value.trim();

  const result = useMemo(() => {
    if (!catalog || trimmed.length < 2) return null;
    return searchProducts(catalog, trimmed);
  }, [catalog, trimmed]);

  const suggestions = result?.products.slice(0, MAX_SUGGESTIONS) || [];

  const brandMatches = useMemo(() => {
    if (!catalog || trimmed.length < 2) return [];
    const q = trimmed.toLowerCase();
    const brands = new Set<string>();
    catalog.forEach((product) => {
      if (product.brand && product.brand.toLowerCase().includes(q)) brands.add(product.brand);
    });
    return Array.from(brands).slice(0, 4);
  }, [catalog, trimmed]);

  const categoryMatches = useMemo(() => {
    if (trimmed.length < 2) return [];
    const q = trimmed.toLowerCase();
    return NAVIGATION_MENU_GROUPS.filter(
      (group) =>
        group.name.toLowerCase().includes(q) ||
        group.aliases.some((alias) => alias.includes(q)) ||
        Boolean(resolveCategory(trimmed) && group.categorySlugs.includes(resolveCategory(trimmed)!.slug)),
    );
  }, [trimmed]);

  // Close when clicking outside; record abandoned searches (typed but never submitted).
  useEffect(() => {
    const handlePointer = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
    };
  }, []);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open && !submittedRef.current && trimmed.length >= 3 && result) {
      logSearch({ query: trimmed, resultsCount: result.products.length, source: "typeahead" });
    }
    wasOpen.current = open;
    if (open) submittedRef.current = false;
  }, [open, result, trimmed]);

  const goToResults = (query: string) => {
    const q = query.trim();
    if (!q) return;
    submittedRef.current = true;
    setOpen(false);
    navigate(`/products?search=${encodeURIComponent(q)}`);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      openProduct(suggestions[activeIndex]);
      return;
    }
    goToResults(value);
  };

  const openProduct = (product: SearchableProduct) => {
    submittedRef.current = true;
    logSearch({ query: trimmed, resultsCount: result?.products.length ?? 0, source: "suggestion" });
    setOpen(false);
    navigate(`/products/${product.id}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !suggestions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  const showPanel = open && trimmed.length >= 2;
  const noResults = Boolean(result && result.products.length === 0);

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      <form onSubmit={handleSubmit} role="search">
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Search products"
            placeholder={placeholder}
            className="h-11 pl-9 pr-24 text-base md:h-10 md:text-sm [&::-webkit-search-cancel-button]:hidden"
            value={value}
            onFocus={() => {
              ensureCatalog();
              setOpen(true);
            }}
            onChange={(event) => {
              ensureCatalog();
              setValue(event.target.value);
              setActiveIndex(-1);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />
          {value ? (
            <button
              type="button"
              className="absolute right-[4.75rem] top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setValue("");
                setOpen(false);
              }}
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
          <Button type="submit" size="sm" className="absolute right-0 top-0 h-full rounded-l-none px-4">
            Search
          </Button>
        </div>
      </form>

      {showPanel ? (
        <div className="absolute inset-x-0 top-full z-[60] mt-2 max-h-[70vh] overflow-y-auto rounded-xl border bg-popover text-popover-foreground shadow-2xl">
          {loading && !catalog ? (
            <div className="flex items-center gap-2 px-4 py-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Searching...
            </div>
          ) : null}

          {result?.didYouMean ? (
            <button
              type="button"
              onClick={() => goToResults(result.didYouMean!)}
              className="block w-full border-b px-4 py-2.5 text-left text-sm hover:bg-muted"
            >
              Did you mean <span className="font-semibold text-primary">{result.didYouMean}</span>?
            </button>
          ) : null}

          {categoryMatches.length || brandMatches.length ? (
            <div className="flex flex-wrap gap-2 border-b px-4 py-3">
              {categoryMatches.map((group) => (
                <Link
                  key={group.id}
                  to={getNavigationGroupPath(group.id)}
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                >
                  {group.name}
                </Link>
              ))}
              {brandMatches.map((brand) => (
                <Link
                  key={brand}
                  to={`/products?brand=${encodeURIComponent(brand)}`}
                  onClick={() => setOpen(false)}
                  className="rounded-full border px-3 py-1 text-xs font-medium hover:border-primary hover:text-primary"
                >
                  {brand}
                </Link>
              ))}
            </div>
          ) : null}

          {suggestions.length ? (
            <ul className="py-1" role="listbox">
              {!result?.exact ? (
                <li className="px-4 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Closest matches
                </li>
              ) : null}
              {suggestions.map((product, index) => {
                const price = product.discount_price || product.price;
                return (
                  <li key={product.id} role="option" aria-selected={index === activeIndex}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => openProduct(product)}
                      className={cn(
                        "flex w-full items-center gap-3 px-4 py-2 text-left",
                        index === activeIndex ? "bg-muted" : "hover:bg-muted",
                      )}
                    >
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md bg-muted">
                        {product.images?.[0] ? (
                          <img src={optimizedImage(product.images[0], 320)} onError={imageFallback(product.images[0])} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium">{product.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {product.brand ? `${product.brand} · ` : ""}
                          <span className="font-semibold text-foreground">KSh {price.toLocaleString()}</span>
                          {product.stock === 0 ? " · Out of stock" : ""}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
              {!result?.exact ? (
                <li className="border-t px-4 py-2.5 text-xs text-muted-foreground">
                  Not exactly what you want?{" "}
                  <a
                    href={`${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(`Hello Techify, do you have: ${trimmed}?`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      submittedRef.current = true;
                      logSearch({ query: trimmed, resultsCount: result?.products.length ?? 0, source: "search" });
                    }}
                    className="font-semibold text-[#0E7A6D] underline"
                  >
                    Ask us on WhatsApp
                  </a>{" "}
                  and we will source it for you.
                </li>
              ) : null}
              <li>
                <button
                  type="button"
                  onClick={() => goToResults(value)}
                  className="block w-full border-t px-4 py-2.5 text-left text-sm font-medium text-primary hover:bg-muted"
                >
                  See all results for "{trimmed}"
                </button>
              </li>
            </ul>
          ) : null}

          {noResults ? (
            <div className="space-y-3 px-4 py-4 text-sm">
              <p>
                We don&apos;t have <span className="font-semibold">"{trimmed}"</span> listed right now.
              </p>
              <p className="text-muted-foreground">
                We&apos;ve noted your request. Ask us on WhatsApp and we&apos;ll source it for you.
              </p>
              <a
                href={`${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(`Hello Techify, do you have: ${trimmed}?`)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  submittedRef.current = true;
                  logSearch({ query: trimmed, resultsCount: 0, source: "search" });
                }}
                className="inline-flex items-center rounded-full bg-[#25D366] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1ebe5b]"
              >
                Ask on WhatsApp
              </a>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
