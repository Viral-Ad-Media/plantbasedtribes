import { PostsTable, type ListParams } from "../_components/posts-table";

export const metadata = { title: "Pages" };

export default async function PagesPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  return <PostsTable type="page" params={await searchParams} />;
}
