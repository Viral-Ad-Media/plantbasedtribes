import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

const { post, category, postCategory } = schema;

/** Top-level "shelves" a reader browses the blog by, in display order. */
export const SHELVES = [
  { path: "soups", label: "Soups" },
  { path: "salads", label: "Salads" },
  { path: "mains", label: "Mains" },
  { path: "noodles-and-sushi", label: "Noodles & sushi" },
  { path: "drinks", label: "Drinks" },
  { path: "desserts-and-snacks", label: "Desserts & snacks" },
  { path: "articles", label: "Guides" },
] as const;

export type BlogPost = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  image: string | null;
  imageAlt: string | null;
  kind: string;
  publishedAt: Date;
  totalMinutes: number | null;
  readMinutes: number;
  /** Label of the post's top-level shelf, e.g. "Soups" */
  category: string | null;
  categoryPath: string | null;
  /** Every category path the post is filed under */
  paths: string[];
};

/** All published blog posts with their shelf and reading time, newest first. */
export async function getBlogPosts(): Promise<BlogPost[]> {
  const [rows, links] = await Promise.all([
    db
      .select({
        id: post.id,
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        image: post.image,
        imageAlt: post.imageAlt,
        kind: post.kind,
        publishedAt: post.publishedAt,
        prep: post.prepMinutes,
        cook: post.cookMinutes,
        words: sql<number>`coalesce(array_length(regexp_split_to_array(trim(${post.content}), '\\s+'), 1), 0)`,
      })
      .from(post)
      .where(and(eq(post.status, "published"), eq(post.type, "post")))
      .orderBy(desc(post.publishedAt), desc(post.id)),
    db
      .select({ postId: postCategory.postId, path: category.path, parentPath: category.parentPath })
      .from(postCategory)
      .innerJoin(category, eq(postCategory.categoryId, category.id)),
  ]);

  const pathsByPost = new Map<number, string[]>();
  for (const l of links) {
    const list = pathsByPost.get(l.postId) ?? [];
    list.push(l.path);
    pathsByPost.set(l.postId, list);
  }

  return rows.map((r) => {
    const paths = pathsByPost.get(r.id) ?? [];
    const shelf = SHELVES.find((s) => paths.some((p) => p === s.path || p.startsWith(`${s.path}/`)));
    const total = (r.prep ?? 0) + (r.cook ?? 0);
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      excerpt: r.excerpt,
      image: r.image,
      imageAlt: r.imageAlt,
      kind: r.kind,
      publishedAt: r.publishedAt,
      totalMinutes: total || null,
      readMinutes: readMinutes(Number(r.words)),
      category: shelf?.label ?? null,
      categoryPath: shelf?.path ?? null,
      paths,
    };
  });
}

export function readMinutes(words: number) {
  return Math.max(1, Math.round(words / 220));
}

export function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
