import "server-only";
import type { Metadata } from "next";
import type { Post } from "@/db/schema";
import { SITE } from "@/lib/site";
import { buildJsonLd } from "./schema";

/** Next.js metadata for a post or page, from its SEO fields (Rank Math-style fallbacks). */
export function buildPostMetadata(p: Post): Metadata {
  const title = p.seoTitle?.trim();
  const description = (p.metaDescription || p.excerpt || "").trim();
  const robots = (p.robots || "index,follow").split(",").map((r) => r.trim());
  const image = p.ogImage || p.image || undefined;
  return {
    title: title ? { absolute: title } : p.title,
    description,
    keywords: [p.focusKeyword, ...(p.secondaryKeywords ?? "").split(",")].map((k) => k?.trim()).filter(Boolean) as string[],
    alternates: { canonical: p.canonicalUrl || `/${p.slug}` },
    robots: {
      index: !robots.includes("noindex"),
      follow: !robots.includes("nofollow"),
      noarchive: robots.includes("noarchive"),
      noimageindex: robots.includes("noimageindex"),
      nosnippet: robots.includes("nosnippet"),
    },
    openGraph: {
      title: p.ogTitle || title || p.title,
      description: p.ogDescription || description,
      type: "article",
      url: `/${p.slug}`,
      publishedTime: p.publishedAt.toISOString(),
      modifiedTime: p.updatedAt.toISOString(),
      images: image ? [{ url: image, alt: p.imageAlt ?? p.title }] : [SITE.ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: p.ogTitle || title || p.title,
      description: p.ogDescription || description,
      images: image ? [image] : [SITE.ogImage],
    },
  };
}

/** Full JSON-LD @graph for a post, already escaped for a <script> tag via JSON.stringify(...).replace(/</g, "\\u003c"). */
export function buildPostJsonLd(p: Post, categories: { name: string; path: string }[] = [], authorName?: string | null) {
  return buildJsonLd({ ...p, categories, authorName }, { url: SITE.url, name: SITE.name, logo: "/brand/plant-based-tribe-01-trim.png" });
}
