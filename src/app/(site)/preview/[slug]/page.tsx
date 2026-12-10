import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { getPostBySlug } from "@/lib/content";
import { PostView } from "../../[slug]/post-view";

/** Draft preview for signed-in staff. Rendered on request and never cached or indexed. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await requireStaff())) notFound();
  const post = await getPostBySlug((await params).slug, true);
  if (!post) notFound();
  return <PostView post={post} isPreview />;
}
