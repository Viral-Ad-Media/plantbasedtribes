import { PostsTable, type ListParams } from "../_components/posts-table";

export const metadata = { title: "Posts" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  return <PostsTable type="post" params={await searchParams} />;
}
