import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostGrid } from "@/components/post-card";
import { getPostsWithTag, getTagBySlug } from "@/lib/content";

type Props = { params: Promise<{ slug: string }> };

/** Rendered on the first visit, then served from the cache until the admin saves content (or a day passes). */
export const revalidate = 86400;
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = await getTagBySlug((await params).slug);
  return tag ? { title: `${tag.name} recipes`, description: tag.description ?? `Plant-based recipes and guides tagged ${tag.name}.`, robots: { index: false, follow: true } } : {};
}

export default async function TagPage({ params }: Props) {
  const tag = await getTagBySlug((await params).slug);
  if (!tag) notFound();
  const posts = await getPostsWithTag(tag.id);
  return (
    <div className="mx-auto max-w-7xl px-6 pt-12 md:pt-20 lg:px-10">
      <p className="text-[15px] text-muted">Tag</p>
      <h1 className="mt-3 display text-[2.5rem] text-ink md:text-6xl">{tag.name}</h1>
      {tag.description && <p className="mt-5 max-w-[38rem] text-lg leading-relaxed text-muted">{tag.description}</p>}
      <div className="mt-10 md:mt-14">
        <PostGrid posts={posts} />
      </div>
    </div>
  );
}
