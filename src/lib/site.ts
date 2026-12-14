export const SITE = {
  name: "Plant Based Tribes",
  tagline: "Simple, joyful plant-based recipes",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://plantbasedtribes.com",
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
