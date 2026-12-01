"use server";

import { and, desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { canEditOthers, canPublish, requireStaff } from "@/lib/auth";
import { slugify, splitKeywords } from "@/lib/seo/analyze";
import { refreshScores, scorePost } from "@/lib/seo/server";
import { renderPostHtml } from "@/lib/render";

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);

const Payload = z.object({
  type: z.enum(["post", "page"]),
  title: z.string().trim().min(1, "Add a title").max(200),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "The slug may only use lowercase letters, numbers and dashes"),
  content: z.string().max(200_000),
  excerpt: z.string().trim().max(500),
  kind: z.enum(["recipe", "article"]),
  prepMinutes: z.number().int().min(0).max(10000).nullable(),
  cookMinutes: z.number().int().min(0).max(10000).nullable(),
  servings: opt(50),
  image: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("/") || v.startsWith("https://"), "Featured image must be a site path or https:// URL")
    .transform((v) => v || null),
  imageAlt: opt(200),
  categoryIds: z.array(z.number().int()),
  tags: z.array(z.string().trim().min(1).max(60)).max(30),
  focusKeyword: opt(100),
  secondaryKeywords: opt(300),
  seoTitle: opt(120),
  metaDescription: opt(320),
  canonicalUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\//.test(v) || v.startsWith("/"), "Canonical URL must start with https:// or /")
    .transform((v) => v || null),
  robots: z.string().trim().max(100),
  ogTitle: opt(120),
  ogDescription: opt(320),
  ogImage: opt(500),
  schemaType: z.enum(["auto", "Recipe", "Article", "BlogPosting", "NewsArticle", "none"]),
  showToc: z.boolean(),
  publishedAt: z.string().nullable(),
});
export type PostPayload = z.input<typeof Payload>;
export type SaveIntent = "draft" | "pending" | "publish";
export type SaveResult =
  | { ok: true; id: number; status: string; score: number; message: string }
  | { ok: false; error: string; score?: number; failing?: string[]; id?: number };

async function loadOwned(id: number) {
  const session = await requireStaff();
  if (!session) return { error: "You need to be signed in." } as const;
  const [row] = await db.select().from(schema.post).where(eq(schema.post.id, id)).limit(1);
  if (!row) return { error: "That post no longer exists." } as const;
  if (!canEditOthers(session.role) && row.authorId !== session.user.id) return { error: "You can only edit your own posts." } as const;
  return { session, row } as const;
}

async function setTags(postId: number, names: string[]) {
  await db.delete(schema.postTag).where(eq(schema.postTag.postId, postId));
  const ids: number[] = [];
  for (const name of names) {
    const slug = slugify(name);
    if (!slug) continue;
    const [t] = await db
      .insert(schema.tag)
      .values({ slug, name })
      .onConflictDoUpdate({ target: schema.tag.slug, set: { slug } })
      .returning({ id: schema.tag.id });
    ids.push(t.id);
  }
  const unique = [...new Set(ids)];
  if (unique.length) await db.insert(schema.postTag).values(unique.map((tagId) => ({ postId, tagId })));
}

async function setCategories(postId: number, ids: number[]) {
  await db.delete(schema.postCategory).where(eq(schema.postCategory.postId, postId));
  const unique = [...new Set(ids)];
  if (unique.length) await db.insert(schema.postCategory).values(unique.map((categoryId) => ({ postId, categoryId })));
}

export async function savePost(id: number | null, input: PostPayload, intent: SaveIntent): Promise<SaveResult> {
  const session = await requireStaff();
  if (!session) return { ok: false, error: "You need to be signed in." };
  const parsed = Payload.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(" ") };
  const { categoryIds, tags, publishedAt, ...data } = parsed.data;
  data.secondaryKeywords = splitKeywords(data.secondaryKeywords).join(", ") || null;

  let existing: typeof schema.post.$inferSelect | null = null;
  if (id) {
    const owned = await loadOwned(id);
    if ("error" in owned) return { ok: false, error: owned.error! };
    existing = owned.row;
  }
  const clash = await db.select({ id: schema.post.id }).from(schema.post).where(eq(schema.post.slug, data.slug)).limit(1);
  if (clash[0] && clash[0].id !== id) return { ok: false, error: "Another post or page already uses that slug." };

  const { result, settings } = await scorePost(data, id);
  const failing = result.checks.filter((c) => c.status !== "pass").map((c) => c.message);
  const wasPublished = existing?.status === "published";

  let status = intent === "publish" ? "published" : intent === "pending" ? "pending" : "draft";
  if (intent === "publish" && !canPublish(session.role)) status = "pending";

  let gateMessage: string | null = null;
  // Publish gate: posts must reach the SEO threshold to go (or stay) live.
  if (status === "published" && data.type === "post" && result.score < settings.publishThreshold) {
    if (wasPublished) {
      return {
        ok: false,
        score: result.score,
        failing,
        error: `Not updated. This post is live, and the change would drop its SEO score to ${result.score}/100 (minimum ${settings.publishThreshold}). Fix the items below, or switch it to draft first.`,
      };
    }
    status = existing?.status === "pending" ? "pending" : "draft";
    gateMessage = `Saved as ${status}. Publishing needs an SEO score of ${settings.publishThreshold}+, this post scores ${result.score}.`;
  }

  const when = publishedAt ? new Date(publishedAt) : null;
  const values = {
    ...data,
    status,
    seoScore: result.score,
    seoCheckedAt: new Date(),
    updatedAt: new Date(),
    ...(when && !Number.isNaN(when.getTime())
      ? { publishedAt: when }
      : status === "published" && !wasPublished
        ? { publishedAt: new Date() }
        : {}),
  };

  let postId = id;
  if (id) {
    await db.update(schema.post).set(values).where(eq(schema.post.id, id));
  } else {
    const [row] = await db.insert(schema.post).values({ ...values, authorId: session.user.id }).returning({ id: schema.post.id });
    postId = row.id;
  }
  await setCategories(postId!, data.type === "post" ? categoryIds : []);
  await setTags(postId!, data.type === "post" ? tags : []);

  // Revision of the saved state; clear this user's autosave.
  await db.insert(schema.revision).values({ postId: postId!, authorId: session.user.id, title: data.title, data: { ...parsed.data } });
  await db.delete(schema.revision).where(and(eq(schema.revision.postId, postId!), eq(schema.revision.autosave, true), eq(schema.revision.authorId, session.user.id)));

  revalidatePath("/", "layout");
  const label = data.type === "page" ? "Page" : "Post";
  if (gateMessage) return { ok: false, id: postId!, score: result.score, failing, error: gateMessage };
  const message =
    status === "published"
        ? wasPublished
          ? `${label} updated.`
          : `${label} published.`
        : status === "pending"
          ? `${label} submitted for review.`
          : `${label} draft updated.`;
  return { ok: true, id: postId!, status, score: result.score, message };
}

/** Autosave: one rolling revision per post and user, never touches the live post. */
export async function autosavePost(id: number, input: PostPayload) {
  const owned = await loadOwned(id);
  if ("error" in owned) return { ok: false as const };
  const where = and(eq(schema.revision.postId, id), eq(schema.revision.autosave, true), eq(schema.revision.authorId, owned.session.user.id));
  await db.delete(schema.revision).where(where);
  await db.insert(schema.revision).values({ postId: id, authorId: owned.session.user.id, autosave: true, title: input.title || "(no title)", data: input });
  return { ok: true as const, at: new Date().toISOString() };
}

export async function discardAutosave(id: number) {
  const owned = await loadOwned(id);
  if ("error" in owned) return;
  await db.delete(schema.revision).where(and(eq(schema.revision.postId, id), eq(schema.revision.autosave, true), eq(schema.revision.authorId, owned.session.user.id)));
}

export async function restoreRevision(revisionId: number) {
  const [rev] = await db.select().from(schema.revision).where(eq(schema.revision.id, revisionId)).limit(1);
  if (!rev) return { ok: false as const, error: "Revision not found." };
  const owned = await loadOwned(rev.postId);
  if ("error" in owned) return { ok: false as const, error: owned.error! };
  const d = rev.data as PostPayload;
  // Restoring keeps the current status; the publish gate still applies to live posts.
  const intent: SaveIntent = owned.row.status === "published" ? "publish" : owned.row.status === "pending" ? "pending" : "draft";
  const res = await savePost(rev.postId, { ...d, type: owned.row.type as "post" | "page" }, intent);
  if (!res.ok) return res;
  redirect(`/admin/posts/${rev.postId}?message=${encodeURIComponent("Post restored to revision from " + rev.createdAt.toISOString().slice(0, 16).replace("T", " "))}`);
}

export async function previewMarkdown(md: string) {
  if (!(await requireStaff())) return "";
  return (await renderPostHtml(md)).html;
}

/* ---------------------------- status changes ---------------------------- */

export async function trashPost(id: number) {
  const owned = await loadOwned(id);
  if ("error" in owned) return;
  await db.update(schema.post).set({ status: "trash", updatedAt: new Date() }).where(eq(schema.post.id, id));
  revalidatePath("/", "layout");
  redirect(`/admin/${owned.row.type === "page" ? "pages" : "posts"}?message=${encodeURIComponent("1 item moved to the Trash.")}`);
}

export async function bulkPosts(form: FormData) {
  const session = await requireStaff();
  if (!session) return;
  const type = form.get("type") === "page" ? "page" : "post";
  const back = String(form.get("back") || `/admin/${type}s`);
  const action = String(form.get("action") || form.get("action2") || "");
  let ids = form.getAll("ids").map(Number).filter(Number.isInteger);
  if (!ids.length || !action) redirect(back);
  if (!canEditOthers(session.role)) {
    const own = await db.select({ id: schema.post.id }).from(schema.post).where(and(inArray(schema.post.id, ids), eq(schema.post.authorId, session.user.id)));
    ids = own.map((r) => r.id);
  }
  let msg = "";
  if (action === "trash") {
    await db.update(schema.post).set({ status: "trash" }).where(inArray(schema.post.id, ids));
    msg = `${ids.length} item${ids.length === 1 ? "" : "s"} moved to the Trash.`;
  } else if (action === "restore") {
    await db.update(schema.post).set({ status: "draft" }).where(inArray(schema.post.id, ids));
    msg = `${ids.length} item${ids.length === 1 ? "" : "s"} restored from the Trash as drafts.`;
  } else if (action === "delete") {
    await db.delete(schema.post).where(and(inArray(schema.post.id, ids), eq(schema.post.status, "trash")));
    msg = `${ids.length} item${ids.length === 1 ? "" : "s"} permanently deleted.`;
  } else if (action === "draft") {
    await db.update(schema.post).set({ status: "draft" }).where(inArray(schema.post.id, ids));
    msg = `${ids.length} item${ids.length === 1 ? "" : "s"} switched to draft.`;
  } else if (action === "publish") {
    if (!canPublish(session.role)) redirect(back);
    await refreshScores(ids);
    const { getSeoSettings } = await import("@/lib/settings");
    const { publishThreshold } = await getSeoSettings();
    const rows = await db.select({ id: schema.post.id, score: schema.post.seoScore, type: schema.post.type }).from(schema.post).where(inArray(schema.post.id, ids));
    const ok = rows.filter((r) => r.type === "page" || (r.score ?? 0) >= publishThreshold).map((r) => r.id);
    if (ok.length) await db.update(schema.post).set({ status: "published" }).where(inArray(schema.post.id, ok));
    msg = `${ok.length} published.${rows.length - ok.length ? ` ${rows.length - ok.length} skipped: below the SEO score of ${publishThreshold}.` : ""}`;
  } else if (action === "rescore") {
    const n = await refreshScores(ids);
    msg = `Recalculated the SEO score of ${n} item${n === 1 ? "" : "s"}.`;
  } else if (action === "edit") {
    // Bulk edit: add categories / tags, change status or type.
    const addCats = form.getAll("bulk_categories").map(Number).filter(Number.isInteger);
    const addTags = String(form.get("bulk_tags") || "").split(",").map((t) => t.trim()).filter(Boolean);
    const removeCats = form.get("bulk_remove_categories") === "on";
    const kind = String(form.get("bulk_kind") || "");
    for (const id of ids) {
      if (removeCats && addCats.length) {
        await db.delete(schema.postCategory).where(and(eq(schema.postCategory.postId, id), inArray(schema.postCategory.categoryId, addCats)));
      } else if (addCats.length) {
        await db.insert(schema.postCategory).values(addCats.map((categoryId) => ({ postId: id, categoryId }))).onConflictDoNothing();
      }
      for (const name of addTags) {
        const [t] = await db.insert(schema.tag).values({ slug: slugify(name), name }).onConflictDoUpdate({ target: schema.tag.slug, set: { name: schema.tag.name } }).returning({ id: schema.tag.id });
        await db.insert(schema.postTag).values({ postId: id, tagId: t.id }).onConflictDoNothing();
      }
    }
    if (kind === "recipe" || kind === "article") await db.update(schema.post).set({ kind }).where(inArray(schema.post.id, ids));
    msg = `${ids.length} item${ids.length === 1 ? "" : "s"} updated.`;
  }
  revalidatePath("/", "layout");
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}message=${encodeURIComponent(msg)}`);
}

export async function latestRevisions(postId: number) {
  return db.select().from(schema.revision).where(eq(schema.revision.postId, postId)).orderBy(desc(schema.revision.createdAt)).limit(50);
}
