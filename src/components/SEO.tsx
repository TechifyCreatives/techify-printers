import { useEffect } from "react";

const SITE_NAME = "Techify Printers";
const BASE_URL = "https://techify-printers.vercel.app";
const DEFAULT_OG_IMAGE = `${BASE_URL}/android-chrome-512x512.png`;

interface SEOProps {
  title: string;
  description: string;
  keywords?: string;
  ogImage?: string;
  ogType?: string;
  canonical?: string;
  /** Inject a JSON-LD structured data object into <head> */
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  /** Set true for admin/private pages to prevent indexing */
  noIndex?: boolean;
}

/**
 * SEO component — updates document.head meta tags dynamically per page.
 * Also supports injecting JSON-LD structured data and canonical URLs.
 */
export const SEO = ({
  title,
  description,
  keywords,
  ogImage = DEFAULT_OG_IMAGE,
  ogType = "website",
  canonical,
  jsonLd,
  noIndex = false,
}: SEOProps) => {
  useEffect(() => {
    const fullTitle = `${title} | ${SITE_NAME}`;
    document.title = fullTitle;

    const set = (
      attr: "name" | "property",
      value: string,
      content: string,
    ) => {
      let el = document.querySelector<HTMLMetaElement>(
        `meta[${attr}="${value}"]`,
      );
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, value);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    // ── Standard ─────────────────────────────────────────────────────────────
    set("name", "description", description);
    if (keywords) set("name", "keywords", keywords);
    set("name", "robots", noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1");

    // ── Open Graph ────────────────────────────────────────────────────────────
    set("property", "og:title", fullTitle);
    set("property", "og:description", description);
    set("property", "og:type", ogType);
    set("property", "og:image", ogImage.startsWith("http") ? ogImage : `${BASE_URL}${ogImage}`);
    set("property", "og:url", canonical || window.location.href);
    set("property", "og:site_name", SITE_NAME);
    set("property", "og:locale", "en_KE");

    // ── Twitter Card ──────────────────────────────────────────────────────────
    set("name", "twitter:card", "summary_large_image");
    set("name", "twitter:title", fullTitle);
    set("name", "twitter:description", description);
    set("name", "twitter:image", ogImage.startsWith("http") ? ogImage : `${BASE_URL}${ogImage}`);
    set("name", "twitter:site", "@TechifyPrinters");

    // ── Canonical ─────────────────────────────────────────────────────────────
    const canonicalUrl = canonical || window.location.href;
    let linkEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!linkEl) {
      linkEl = document.createElement("link");
      linkEl.setAttribute("rel", "canonical");
      document.head.appendChild(linkEl);
    }
    linkEl.setAttribute("href", canonicalUrl);

    // ── JSON-LD structured data ───────────────────────────────────────────────
    const scriptId = "seo-json-ld";
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (jsonLd) {
      if (!scriptEl) {
        scriptEl = document.createElement("script");
        scriptEl.id = scriptId;
        scriptEl.type = "application/ld+json";
        document.head.appendChild(scriptEl);
      }
      // Support both single object and array (merged as @graph)
      const graph = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
      scriptEl.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": graph,
      });
    } else if (scriptEl) {
      scriptEl.remove();
    }
  }, [title, description, keywords, ogImage, ogType, canonical, jsonLd, noIndex]);

  return null;
};
