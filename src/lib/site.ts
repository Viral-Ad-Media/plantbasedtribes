/**
 * The canonical production address. Vercel serves the site on www.plantbasedtribes.com and
 * 308-redirects the bare domain to it, so every sitemap, canonical and Open Graph URL must use www.
 */
export const PRODUCTION_URL = "https://www.plantbasedtribes.com";

/**
 * NEXT_PUBLIC_SITE_URL can override the address (e.g. for a staging domain), but a *.vercel.app
 * host or the bare domain that redirects is never used: either would point search engines at URLs
 * that redirect or that duplicate the real site.
 */
function canonicalSiteUrl(raw: string | undefined) {
  const value = raw?.trim();
  if (!value) return PRODUCTION_URL;
  try {
    const u = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (u.hostname.endsWith(".vercel.app")) return PRODUCTION_URL;
    if (u.hostname === "plantbasedtribes.com") return PRODUCTION_URL;
    return `${u.protocol}//${u.host}`;
  } catch {
    return PRODUCTION_URL;
  }
}

export const SITE = {
  name: "Plant Based Tribes",
  tagline: "Simple, joyful plant-based recipes",
  url: canonicalSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  /** Default share image (1200x630) for pages and posts without their own. */
  ogImage: { url: "/og-default.jpg", width: 1200, height: 630, alt: "Plant Based Tribes: simple, joyful plant-based recipes" },
  themeColor: "#faf8f3",
};

export const NAV = [
  { href: "/plant-based-recipe", label: "Recipes" },
  { href: "/category/soups", label: "Soups" },
  { href: "/category/salads", label: "Salads" },
  { href: "/category/drinks", label: "Drinks" },
  { href: "/category/desserts-and-snacks", label: "Desserts" },
  { href: "/category/articles", label: "Guides" },
  { href: "/about-author", label: "About" },
];
