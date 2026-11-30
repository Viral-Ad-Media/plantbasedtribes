import { TermEdit } from "../../_components/terms";
export const metadata = { title: "Edit Tag" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  return <TermEdit kind="tag" id={Number((await params).id)} error={(await searchParams).error} />;
}
