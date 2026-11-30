import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";

/** Tools → Export: everything except user accounts and uploaded file bytes, as JSON. */
export async function GET() {
  if (!(await requireAdmin())) return new Response("Forbidden", { status: 403 });
  const [posts, categories, tags, postCategories, postTags, products, redirects, options, media] = await Promise.all([
    db.select().from(schema.post),
    db.select().from(schema.category),
    db.select().from(schema.tag),
    db.select().from(schema.postCategory),
    db.select().from(schema.postTag),
    db.select().from(schema.product),
    db.select().from(schema.redirect),
    db.select().from(schema.option),
    db.select({ id: schema.media.id, filename: schema.media.filename, url: schema.media.url, mime: schema.media.mime, alt: schema.media.alt, title: schema.media.title, caption: schema.media.caption }).from(schema.media),
  ]);
  const catPath = new Map(categories.map((c) => [c.id, c.path]));
  const tagSlug = new Map(tags.map((t) => [t.id, t.slug]));
  const body = {
    format: "plantbasedtribes-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categories.map(({ id: _id, ...c }) => c),
    tags: tags.map(({ id: _id, ...t }) => t),
    posts: posts.map(({ id, authorId: _a, ...p }) => ({
      ...p,
      categories: postCategories.filter((x) => x.postId === id).map((x) => catPath.get(x.categoryId)),
      tags: postTags.filter((x) => x.postId === id).map((x) => tagSlug.get(x.tagId)),
    })),
    products,
    redirects: redirects.map(({ id: _id, ...r }) => r),
    options,
    media,
  };
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="plantbasedtribes-export-${date}.json"` },
  });
}
