import { and, asc, count, desc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, schema } from "@/db";
import { canEditOthers, canPublish, requireStaff } from "@/lib/auth";
import { getAllCategories } from "@/lib/content";
import { getGeneralSettings, getSeoSettings } from "@/lib/settings";
import { otherFocusKeywords } from "@/lib/seo/server";
import { SITE } from "@/lib/site";
import type { PostPayload } from "../posts/actions";
import { PostEditor } from "./post-editor";

export async function EditorPage({ id, type, message }: { id: number | null; type?: "post" | "page"; message?: string }) {
  const session = (await requireStaff())!;
  const [categories, tags, products, seo, general, others] = await Promise.all([
    getAllCategories(),
    db.select({ name: schema.tag.name }).from(schema.tag).orderBy(asc(schema.tag.name)),
    db.select({ id: schema.product.id, name: schema.product.name }).from(schema.product).orderBy(asc(schema.product.name)),
    getSeoSettings(),
    getGeneralSettings(),
    otherFocusKeywords(id),
  ]);

  let initial: PostPayload = {
    type: type ?? "post",
    title: "",
    slug: "",
    content: "",
    excerpt: "",
    kind: "recipe",
    prepMinutes: null,
    cookMinutes: null,
    servings: "",
    image: "",
    imageAlt: "",
    categoryIds: [],
    tags: [],
    focusKeyword: "",
    secondaryKeywords: "",
    seoTitle: "",
    metaDescription: "",
    canonicalUrl: "",
    robots: "index,follow",
    ogTitle: "",
    ogDescription: "",
    ogImage: "",
    schemaType: "auto",
    showToc: type !== "page",
    publishedAt: null,
  };
  let status = "draft";
  let selected: number[] = [];
  let revisionCount = 0;
  let autosave: { data: PostPayload; at: string } | null = null;

  if (id) {
    const [p] = await db.select().from(schema.post).where(eq(schema.post.id, id)).limit(1);
    if (!p || p.status === "trash") notFound();
    if (!canEditOthers(session.role) && p.authorId !== session.user.id) redirect("/admin/posts");
    const [links, tagRows, [{ n }], [auto]] = await Promise.all([
      db.select().from(schema.postCategory).where(eq(schema.postCategory.postId, id)),
      db.select({ name: schema.tag.name }).from(schema.postTag).innerJoin(schema.tag, eq(schema.tag.id, schema.postTag.tagId)).where(eq(schema.postTag.postId, id)),
      db.select({ n: count() }).from(schema.revision).where(and(eq(schema.revision.postId, id), eq(schema.revision.autosave, false))),
      db
        .select()
        .from(schema.revision)
        .where(and(eq(schema.revision.postId, id), eq(schema.revision.autosave, true), eq(schema.revision.authorId, session.user.id)))
        .orderBy(desc(schema.revision.createdAt))
        .limit(1),
    ]);
    selected = links.map((l) => l.categoryId);
    revisionCount = n;
    status = p.status;
    if (auto && auto.createdAt > p.updatedAt) autosave = { data: auto.data as PostPayload, at: auto.createdAt.toISOString() };
    initial = {
      type: p.type as "post" | "page",
      title: p.title,
      slug: p.slug,
      content: p.content,
      excerpt: p.excerpt,
      kind: p.kind as "recipe" | "article",
      prepMinutes: p.prepMinutes,
      cookMinutes: p.cookMinutes,
      servings: p.servings ?? "",
      image: p.image ?? "",
      imageAlt: p.imageAlt ?? "",
      categoryIds: selected,
      tags: tagRows.map((t) => t.name),
      focusKeyword: p.focusKeyword ?? "",
      secondaryKeywords: p.secondaryKeywords ?? "",
      seoTitle: p.seoTitle ?? "",
      metaDescription: p.metaDescription ?? "",
      canonicalUrl: p.canonicalUrl ?? "",
      robots: p.robots,
      ogTitle: p.ogTitle ?? "",
      ogDescription: p.ogDescription ?? "",
      ogImage: p.ogImage ?? "",
      schemaType: p.schemaType as PostPayload["schemaType"],
      showToc: p.showToc,
      publishedAt: p.publishedAt.toISOString(),
    };
  }

  return (
    <PostEditor
      key={id ?? "new"}
      id={id}
      initial={initial}
      status={status}
      categories={categories.map((c) => ({ id: c.id, name: c.name, depth: c.path.split("/").length - 1 }))}
      selectedCategories={selected}
      allTags={tags.map((t) => t.name)}
      products={products}
      seo={seo}
      otherKeywords={others}
      site={{ url: SITE.url, name: general.siteTitle }}
      canPublish={canPublish(session.role)}
      revisionCount={revisionCount}
      autosave={autosave}
      message={message}
    />
  );
}
