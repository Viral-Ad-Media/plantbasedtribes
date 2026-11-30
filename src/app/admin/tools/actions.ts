"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/seo/analyze";
import { refreshScores } from "@/lib/seo/server";

type ImportPost = Partial<typeof schema.post.$inferInsert> & { slug: string; title: string; categories?: string[]; tags?: string[] };

const decode = (s: string) =>
  s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, "&");
const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1].trim()) : "";
};

/** Minimal WordPress WXR (Tools → Export in WordPress) reader, including Rank Math meta. */
function parseWxr(xml: string) {
  const posts: ImportPost[] = [];
  const categories: { name: string; slug: string; parent: string }[] = [];
  for (const m of xml.matchAll(/<wp:category>([\s\S]*?)<\/wp:category>/g))
    categories.push({ name: tag(m[1], "wp:cat_name"), slug: tag(m[1], "wp:category_nicename"), parent: tag(m[1], "wp:category_parent") });
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const it = m[1];
    const type = tag(it, "wp:post_type");
    if (type !== "post" && type !== "page") continue;
    const status = tag(it, "wp:status");
    if (status === "auto-draft" || status === "inherit") continue;
    const meta = Object.fromEntries([...it.matchAll(/<wp:postmeta>([\s\S]*?)<\/wp:postmeta>/g)].map((x) => [tag(x[1], "wp:meta_key"), tag(x[1], "wp:meta_value")]));
    const kws = String(meta.rank_math_focus_keyword ?? "").split(",").map((k) => k.trim()).filter(Boolean);
    const title = tag(it, "title");
    const date = tag(it, "wp:post_date_gmt") || tag(it, "wp:post_date");
    posts.push({
      type,
      title,
      slug: tag(it, "wp:post_name") || slugify(title),
      content: tag(it, "content:encoded").replace(/<!--\s*\/?wp:[\s\S]*?-->/g, "").trim(),
      excerpt: tag(it, "excerpt:encoded"),
      status: status === "publish" ? "published" : status === "pending" ? "pending" : "draft",
      publishedAt: date && !date.startsWith("0000") ? new Date(date.replace(" ", "T") + "Z") : new Date(),
      focusKeyword: kws[0] || null,
      secondaryKeywords: kws.slice(1).join(", ") || null,
      seoTitle: meta.rank_math_title || null,
      metaDescription: meta.rank_math_description || null,
      canonicalUrl: meta.rank_math_canonical_url || null,
      kind: "article",
      categories: [...it.matchAll(/<category domain="category" nicename="([^"]+)">/g)].map((c) => c[1]),
      tags: [...it.matchAll(/<category domain="post_tag" nicename="([^"]+)">([\s\S]*?)<\/category>/g)].map((c) => decode(c[2])),
    });
  }
  // Resolve WordPress category nicenames to full paths.
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const pathOf = (slug: string, depth = 0): string => {
    const c = bySlug.get(slug);
    return c?.parent && depth < 10 ? `${pathOf(c.parent, depth + 1)}/${slug}` : slug;
  };
  return {
    categories: categories.map((c) => ({ name: c.name, slug: c.slug, path: pathOf(c.slug), parentPath: c.parent ? pathOf(c.parent) : null })),
    posts: posts.map((p) => ({ ...p, categories: p.categories?.map((s) => pathOf(s)) })),
  };
}

export async function importContent(form: FormData) {
  const session = await requireAdmin();
  if (!session) redirect("/admin");
  const file = form.get("file");
  const overwrite = form.get("overwrite") === "on";
  if (!(file instanceof File) || !file.size) redirect("/admin/tools?error=Choose+a+file+to+import.");
  const text = await file.text();
  let data: {
    categories?: { name: string; slug: string; path: string; parentPath: string | null; description?: string | null }[];
    tags?: { name: string; slug: string; description?: string | null }[];
    posts?: ImportPost[];
    products?: (typeof schema.product.$inferInsert & { id?: number })[];
    redirects?: (typeof schema.redirect.$inferInsert)[];
    options?: { key: string; value: unknown }[];
  };
  try {
    data = text.trimStart().startsWith("<") ? parseWxr(text) : JSON.parse(text);
  } catch {
    redirect("/admin/tools?error=That+file+isn%27t+a+valid+export+(JSON+or+WordPress+WXR).");
  }

  let created = 0;
  let updated = 0;
  let skipped = 0;
  for (const c of [...(data.categories ?? [])].sort((a, b) => a.path.split("/").length - b.path.split("/").length)) {
    await db.insert(schema.category).values({ name: c.name, slug: c.slug, path: c.path, parentPath: c.parentPath, description: c.description ?? null }).onConflictDoNothing();
  }
  for (const t of data.tags ?? []) await db.insert(schema.tag).values({ name: t.name, slug: t.slug, description: t.description ?? null }).onConflictDoNothing();
  const cats = new Map((await db.select().from(schema.category)).map((c) => [c.path, c.id]));

  for (const raw of data.posts ?? []) {
    if (!raw.slug || !raw.title) continue;
    const { categories = [], tags = [], id: _id, authorId: _a, ...p } = raw as ImportPost & { id?: number };
    for (const k of ["publishedAt", "updatedAt", "seoCheckedAt"] as const) if (p[k]) (p as Record<string, unknown>)[k] = new Date(p[k] as unknown as string);
    const [existing] = await db.select({ id: schema.post.id }).from(schema.post).where(eq(schema.post.slug, p.slug)).limit(1);
    let id: number;
    if (existing) {
      if (!overwrite) {
        skipped++;
        continue;
      }
      await db.update(schema.post).set(p).where(eq(schema.post.id, existing.id));
      id = existing.id;
      updated++;
    } else {
      id = (await db.insert(schema.post).values({ ...p, authorId: session.user.id }).returning({ id: schema.post.id }))[0].id;
      created++;
    }
    await db.delete(schema.postCategory).where(eq(schema.postCategory.postId, id));
    const catIds = [...new Set(categories.map((c) => cats.get(c!)).filter((x): x is number => !!x))];
    if (catIds.length) await db.insert(schema.postCategory).values(catIds.map((categoryId) => ({ postId: id, categoryId })));
    await db.delete(schema.postTag).where(eq(schema.postTag.postId, id));
    for (const t of tags) {
      if (!t) continue;
      const slug = slugify(t);
      const [row] = await db.insert(schema.tag).values({ slug, name: t }).onConflictDoUpdate({ target: schema.tag.slug, set: { slug } }).returning({ id: schema.tag.id });
      await db.insert(schema.postTag).values({ postId: id, tagId: row.id }).onConflictDoNothing();
    }
  }
  for (const { id: _id, createdAt: _c, updatedAt: _u, ...pr } of data.products ?? []) {
    const [ex] = await db.select({ id: schema.product.id }).from(schema.product).where(eq(schema.product.name, pr.name)).limit(1);
    if (!ex) await db.insert(schema.product).values(pr);
  }
  for (const { createdAt: _c, lastHitAt: _l, ...r } of data.redirects ?? []) await db.insert(schema.redirect).values(r).onConflictDoNothing();
  for (const o of data.options ?? []) if (["menus", "widgets", "seo", "general"].includes(o.key) && overwrite) {
    await db.insert(schema.option).values({ key: o.key, value: o.value as object }).onConflictDoUpdate({ target: schema.option.key, set: { value: o.value as object } });
  }
  await refreshScores();
  revalidatePath("/", "layout");
  redirect(`/admin/tools?message=${encodeURIComponent(`Import finished: ${created} created, ${updated} updated, ${skipped} skipped (slug already exists).`)}`);
}
