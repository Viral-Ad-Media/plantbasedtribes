import "server-only";
import { inArray, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import { SITE } from "@/lib/site";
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

const load = cache(async () => {
  try {
    const rows = await db.select().from(schema.option).where(inArray(schema.option.key, ["general", "seo"]));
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

export async function saveOption(key: "general" | "seo", value: object) {
  await db
    .insert(schema.option)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.option.key, set: { value, updatedAt: sql`now()` } });
}
