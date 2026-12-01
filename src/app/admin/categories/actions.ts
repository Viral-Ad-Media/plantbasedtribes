"use server";

import { eq, like, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { canEditOthers, requireStaff } from "@/lib/auth";
import { slugify } from "@/lib/seo/analyze";

async function guard() {
  const s = await requireStaff();
  return s && canEditOthers(s.role);
}

export async function saveCategory(id: number | null, form: FormData) {
  if (!(await guard())) redirect("/admin/categories?error=Only+editors+and+administrators+can+manage+categories.");
  const name = String(form.get("name") || "").trim();
  const slug = slugify(String(form.get("slug") || "") || name);
  const parentPath = String(form.get("parent") || "") || null;
  const description = String(form.get("description") || "").trim() || null;
  if (!name || !slug) redirect(`/admin/categories?error=${encodeURIComponent("A name is required.")}`);
  const path = parentPath ? `${parentPath}/${slug}` : slug;
  const [clash] = await db.select().from(schema.category).where(eq(schema.category.path, path)).limit(1);
  if (clash && clash.id !== id) redirect(`/admin/categories?error=${encodeURIComponent("A category with that slug already exists here.")}`);

  if (id) {
    const [old] = await db.select().from(schema.category).where(eq(schema.category.id, id)).limit(1);
    if (old && (parentPath === old.path || parentPath?.startsWith(`${old.path}/`))) redirect(`/admin/categories/${id}?error=${encodeURIComponent("A category can't be its own parent.")}`);
    await db.update(schema.category).set({ name, slug, path, parentPath, description }).where(eq(schema.category.id, id));
    if (old && old.path !== path) {
      // Move children along with their parent.
      await db
        .update(schema.category)
        .set({
          path: sql`${path} || substr(${schema.category.path}, ${old.path.length + 1})`,
          parentPath: sql`${path} || substr(${schema.category.parentPath}, ${old.path.length + 1})`,
        })
        .where(like(schema.category.path, `${old.path}/%`));
    }
  } else {
    await db.insert(schema.category).values({ name, slug, path, parentPath, description });
  }
  revalidatePath("/", "layout");
  redirect(`/admin/categories?message=${encodeURIComponent(id ? "Category updated." : "Category added.")}`);
}

export async function deleteCategory(id: number) {
  if (!(await guard())) return;
  const [c] = await db.select().from(schema.category).where(eq(schema.category.id, id)).limit(1);
  if (c) {
    // Children move up to the deleted category's parent.
    await db.delete(schema.category).where(or(eq(schema.category.id, id)));
    await db
      .update(schema.category)
      .set({ parentPath: c.parentPath })
      .where(eq(schema.category.parentPath, c.path));
  }
  revalidatePath("/", "layout");
  redirect("/admin/categories?message=Category+deleted.");
}

export async function saveTag(id: number | null, form: FormData) {
  if (!(await guard())) redirect("/admin/tags");
  const name = String(form.get("name") || "").trim();
  const slug = slugify(String(form.get("slug") || "") || name);
  const description = String(form.get("description") || "").trim() || null;
  if (!name || !slug) redirect("/admin/tags?error=A+name+is+required.");
  const [clash] = await db.select().from(schema.tag).where(eq(schema.tag.slug, slug)).limit(1);
  if (clash && clash.id !== id) redirect("/admin/tags?error=A+tag+with+that+slug+already+exists.");
  if (id) await db.update(schema.tag).set({ name, slug, description }).where(eq(schema.tag.id, id));
  else await db.insert(schema.tag).values({ name, slug, description });
  revalidatePath("/", "layout");
  redirect(`/admin/tags?message=${id ? "Tag+updated." : "Tag+added."}`);
}

export async function deleteTag(id: number) {
  if (!(await guard())) return;
  await db.delete(schema.tag).where(eq(schema.tag.id, id));
  revalidatePath("/", "layout");
  redirect("/admin/tags?message=Tag+deleted.");
}

export async function bulkTerms(form: FormData) {
  if (!(await guard())) return;
  const kind = form.get("kind") === "tag" ? "tag" : "category";
  const ids = form.getAll("ids").map(Number).filter(Number.isInteger);
  if (form.get("action") === "delete") {
    for (const id of ids) {
      if (kind === "tag") await db.delete(schema.tag).where(eq(schema.tag.id, id));
      else {
        const [c] = await db.select().from(schema.category).where(eq(schema.category.id, id)).limit(1);
        if (!c) continue;
        await db.delete(schema.category).where(eq(schema.category.id, id));
        await db.update(schema.category).set({ parentPath: c.parentPath }).where(eq(schema.category.parentPath, c.path));
      }
    }
  }
  revalidatePath("/", "layout");
  redirect(`/admin/${kind === "tag" ? "tags" : "categories"}?message=${ids.length}+items+deleted.`);
}
