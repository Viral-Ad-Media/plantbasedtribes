import "server-only";
import { inArray, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import { NAV, SITE } from "@/lib/site";
import { DEFAULT_SEO_SETTINGS, type SeoSettings } from "@/lib/seo/analyze";

export type GeneralSettings = {
  siteTitle: string;
  tagline: string;
  /** Settings → Reading → "Discourage search engines from indexing this site" */
  discourageSearch: boolean;
  postsPerPage: number;
};

export const DEFAULT_GENERAL: GeneralSettings = {
  siteTitle: SITE.name,
  tagline: SITE.tagline,
  discourageSearch: false,
  postsPerPage: 20,
};

export type MenuItem = { label: string; href: string; newTab?: boolean };
export type Menus = { header: MenuItem[]; footer: MenuItem[] };
export type Widgets = {
  footerTagline: string;
  footerNote: string;
  /** Shown above post content site-wide, e.g. an affiliate disclosure. Blank = off. */
  postDisclosure: string;
  /** Optional announcement bar at the top of every page. Blank = off. */
  announcement: string;
  announcementLink: string;
};

export const DEFAULT_MENUS: Menus = {
  header: NAV.map((n) => ({ label: n.label, href: n.href })),
  footer: [
    { label: "Soups", href: "/category/soups" },
    { label: "Salads", href: "/category/salads" },
    { label: "Noodles & sushi", href: "/category/noodles-and-sushi" },
    { label: "Drinks", href: "/category/drinks" },
    { label: "Desserts & snacks", href: "/category/desserts-and-snacks" },
    { label: "Guides", href: "/category/articles" },
    { label: "Tips", href: "/tips" },
    { label: "All posts", href: "/blog" },
  ],
};

export const DEFAULT_WIDGETS: Widgets = {
  footerTagline: "Eat more plants, feel more alive.",
  footerNote: "Recipes are for general inspiration. Talk to a qualified professional before making big changes to your diet.",
  postDisclosure: "",
  announcement: "",
  announcementLink: "",
};

const load = cache(async () => {
  try {
    const rows = await db.select().from(schema.option).where(inArray(schema.option.key, ["general", "seo", "menus", "widgets"]));
    return Object.fromEntries(rows.map((r) => [r.key, r.value as Record<string, unknown>]));
  } catch {
    // Table not migrated yet: fall back to defaults so the public site keeps working.
    return {} as Record<string, Record<string, unknown>>;
  }
});

export async function getGeneralSettings(): Promise<GeneralSettings> {
  return { ...DEFAULT_GENERAL, ...((await load()).general ?? {}) };
}

export async function getSeoSettings(): Promise<SeoSettings> {
  return { ...DEFAULT_SEO_SETTINGS, ...((await load()).seo ?? {}) };
}

export async function getMenus(): Promise<Menus> {
  return { ...DEFAULT_MENUS, ...((await load()).menus ?? {}) } as Menus;
}

export async function getWidgets(): Promise<Widgets> {
  return { ...DEFAULT_WIDGETS, ...((await load()).widgets ?? {}) };
}

export async function saveOption(key: "general" | "seo" | "menus" | "widgets", value: object) {
  await db
    .insert(schema.option)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.option.key, set: { value, updatedAt: sql`now()` } });
}
