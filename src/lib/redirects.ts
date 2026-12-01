import "server-only";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

type Rule = { id: number; source: string; destination: string; code: number };
let cache: { at: number; rules: Map<string, Rule> } | null = null;
const TTL = 60_000;

export function clearRedirectCache() {
  cache = null;
}

async function rules() {
  if (cache && Date.now() - cache.at < TTL) return cache.rules;
  try {
    const rows = await db.select().from(schema.redirect).where(eq(schema.redirect.enabled, true));
    cache = { at: Date.now(), rules: new Map(rows.map((r) => [r.source.toLowerCase(), r])) };
  } catch {
    cache = { at: Date.now(), rules: new Map() };
  }
  return cache.rules;
}

/** Looks up a redirect for a path (trailing slash and case insensitive) and counts the hit. */
export async function findRedirect(pathname: string) {
  const key = (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname).toLowerCase();
  const rule = (await rules()).get(key);
  if (!rule) return null;
  db.update(schema.redirect)
    .set({ hits: sql`${schema.redirect.hits} + 1`, lastHitAt: new Date() })
    .where(eq(schema.redirect.id, rule.id))
    .catch(() => {});
  return rule;
}
