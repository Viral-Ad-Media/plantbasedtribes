import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPostBySlug } from "@/lib/content";
import { buildPostMetadata } from "@/lib/seo/metadata";
import { PostView } from "./post-view";

type Props = { params: Promise<{ slug: string }> };

/**
 * Articles are rendered once and served from the cache. Saving anything in the admin
 * refreshes them straight away (revalidatePath in the admin actions); the daily timer is
 * only a backstop. Nothing is prerendered at build time: each article renders on its
 * first visit. Draft previews live at /preview/[slug], which is the only part that needs
 * to know who is signed in.
 */
export const revalidate = 86400;
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPostBySlug((await params).slug);
  return post ? buildPostMetadata(post) : {};
}

export default async function PostPage({ params }: Props) {
  const post = await getPostBySlug((await params).slug);
  if (!post) notFound();
  return <PostView post={post} />;
}
