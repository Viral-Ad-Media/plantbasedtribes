"use server";

import { desc, eq, ilike } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";

const MAX_BYTES = 12 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/svg+xml", "application/pdf"];

export type MediaItem = { id: number; url: string; filename: string; alt: string; title: string; width: number | null; height: number | null; mime: string };

export async function listMedia(q = ""): Promise<MediaItem[]> {
  if (!(await requireStaff())) return [];
  return db
    .select({ id: schema.media.id, url: schema.media.url, filename: schema.media.filename, alt: schema.media.alt, title: schema.media.title, width: schema.media.width, height: schema.media.height, mime: schema.media.mime })
    .from(schema.media)
    .where(q ? ilike(schema.media.filename, `%${q.replace(/[%_]/g, "")}%`) : undefined)
    .orderBy(desc(schema.media.createdAt), desc(schema.media.id))
    .limit(500);
}

function cleanName(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return base || "file";
}

/**
 * Stores an upload. The browser resizes large photos first (see uploader),
 * so even 20 MB camera files arrive well under the host's request limit.
 */
export async function uploadMedia(form: FormData): Promise<{ ok: true; item: MediaItem } | { ok: false; error: string }> {
  const session = await requireStaff();
  if (!session) return { ok: false, error: "You need to be signed in." };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose a file to upload." };
  if (!TYPES.includes(file.type)) return { ok: false, error: `${file.type || "That file type"} isn't allowed. Use JPG, PNG, WebP, GIF, AVIF, SVG or PDF.` };
  if (file.size > MAX_BYTES) return { ok: false, error: "That file is larger than 12 MB after compression." };
  const buf = Buffer.from(await file.arrayBuffer());
  const filename = cleanName(String(form.get("filename") || file.name));
  const width = Number(form.get("width")) || null;
  const height = Number(form.get("height")) || null;
  const alt = String(form.get("alt") || "").trim();
  const [row] = await db
    .insert(schema.media)
    .values({ filename, url: `pending-${crypto.randomUUID()}`, mime: file.type, size: file.size, width, height, alt, title: filename.replace(/\.[a-z0-9]+$/, "").replace(/-/g, " "), data: buf.toString("base64"), uploadedBy: session.user.id })
    .returning();
  const url = `/media/${row.id}/${filename}`;
  await db.update(schema.media).set({ url }).where(eq(schema.media.id, row.id));
  revalidatePath("/admin/media");
  return { ok: true, item: { id: row.id, url, filename, alt, title: row.title, width, height, mime: row.mime } };
}

/** Saves an edited (cropped/rotated/scaled) image over an upload, or as a copy for images that ship with the site. */
export async function replaceMediaImage(id: number, form: FormData): Promise<{ ok: boolean; error?: string; id?: number }> {
  const session = await requireStaff();
  if (!session) return { ok: false, error: "You need to be signed in." };
  const [row] = await db.select().from(schema.media).where(eq(schema.media.id, id)).limit(1);
  const file = form.get("file");
  if (!row || !(file instanceof File)) return { ok: false, error: "Nothing to save." };
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const width = Number(form.get("width")) || null;
  const height = Number(form.get("height")) || null;
  if (row.data) {
    await db.update(schema.media).set({ data, size: file.size, mime: file.type, width, height }).where(eq(schema.media.id, id));
    revalidatePath("/", "layout");
    return { ok: true, id };
  }
  const filename = row.filename.replace(/(\.[a-z0-9]+)?$/, "-edited.jpg");
  const [copy] = await db
    .insert(schema.media)
    .values({ filename, url: `pending-${crypto.randomUUID()}`, mime: file.type, size: file.size, width, height, alt: row.alt, title: `${row.title} (edited)`, caption: row.caption, data, uploadedBy: session.user.id })
    .returning({ id: schema.media.id });
  await db.update(schema.media).set({ url: `/media/${copy.id}/${filename}` }).where(eq(schema.media.id, copy.id));
  revalidatePath("/admin/media");
  return { ok: true, id: copy.id };
}

export async function updateMedia(id: number, form: FormData) {
  if (!(await requireStaff())) return;
  await db
    .update(schema.media)
    .set({ alt: String(form.get("alt") ?? "").trim(), title: String(form.get("title") ?? "").trim(), caption: String(form.get("caption") ?? "").trim() })
    .where(eq(schema.media.id, id));
  revalidatePath("/admin/media");
  redirect(`/admin/media/${id}?message=Media+file+updated.`);
}

export async function deleteMedia(id: number) {
  if (!(await requireStaff())) return;
  await db.delete(schema.media).where(eq(schema.media.id, id));
  revalidatePath("/admin/media");
  redirect("/admin/media?message=Media+file+permanently+deleted.");
}
