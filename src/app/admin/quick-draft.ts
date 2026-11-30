"use server";

import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { slugify } from "@/lib/seo/analyze";

export async function quickDraft(form: FormData) {
  const session = await requireStaff();
  if (!session) return;
  const title = String(form.get("title") || "").trim().slice(0, 200);
  if (!title) return;
  let slug = slugify(title) || "draft";
  for (let i = 2; (await db.query.post.findFirst({ where: (p, { eq }) => eq(p.slug, slug) })); i++) slug = `${slugify(title)}-${i}`;
  const [row] = await db
    .insert(schema.post)
    .values({ title, slug, content: String(form.get("content") || ""), status: "draft", authorId: session.user.id })
    .returning({ id: schema.post.id });
  redirect(`/admin/posts/${row.id}?message=Draft+saved.`);
}
