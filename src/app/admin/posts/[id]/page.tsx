import { notFound } from "next/navigation";
import { EditorPage } from "../../_components/editor-page";

export const metadata = { title: "Edit" };

export default async function EditPost({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  return <EditorPage id={id} message={(await searchParams).message} />;
}
