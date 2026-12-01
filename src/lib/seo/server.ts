import "server-only";
import { and, eq, isNotNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getGeneralSettings, getSeoSettings } from "@/lib/settings";
import { SITE } from "@/lib/site";
import { analyzeSeo, type SeoInput } from "./analyze";

type PostLike = Omit<SeoInput, "siteName" | "siteUrl" | "otherFocusKeywords">;

/** Focus keywords of every other post, for the "keyword already used" check. */
export async function otherFocusKeywords(excludeId?: number | null) {
  const rows = await db
    .select({ k: schema.post.focusKeyword })
    .from(schema.post)
    .where(
      and(
        isNotNull(schema.post.focusKeyword),
        ne(schema.post.status, "trash"),
        excludeId ? ne(schema.post.id, excludeId) : sql`true`,
      ),
    );
  return rows.map((r) => r.k!).filter(Boolean);
}

export async function scorePost(p: PostLike, id?: number | null) {
  const [settings, general, others] = await Promise.all([getSeoSettings(), getGeneralSettings(), otherFocusKeywords(id)]);
  const result = analyzeSeo({ ...p, siteName: general.siteTitle, siteUrl: SITE.url, otherFocusKeywords: others }, settings);
  return { result, settings };
}

/** Recalculates and stores the score of every post (or the given ids). */
export async function refreshScores(ids?: number[]) {
  const [settings, general] = await Promise.all([getSeoSettings(), getGeneralSettings()]);
  const posts = await db.select().from(schema.post).where(ne(schema.post.status, "trash"));
  const keywords = posts.map((p) => ({ id: p.id, k: p.focusKeyword })).filter((x) => x.k);
  let n = 0;
  for (const p of posts) {
    if (ids && !ids.includes(p.id)) continue;
    const { score } = analyzeSeo(
      { ...p, siteName: general.siteTitle, siteUrl: SITE.url, otherFocusKeywords: keywords.filter((x) => x.id !== p.id).map((x) => x.k!) },
      settings,
    );
    await db.update(schema.post).set({ seoScore: score, seoCheckedAt: new Date() }).where(eq(schema.post.id, p.id));
    n++;
  }
  return n;
}
