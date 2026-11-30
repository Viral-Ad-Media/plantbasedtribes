import { TermEdit } from "../../_components/terms";
export const metadata = { title: "Edit Category" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  return <TermEdit kind="category" id={Number((await params).id)} error={(await searchParams).error} />;
}
