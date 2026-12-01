import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { deleteMedia, updateMedia } from "../actions";
import { Heading, Notice, fmtDate } from "../../_components/ui";
import { ImageEditor } from "./image-editor";

export const metadata = { title: "Edit Media" };

export default async function EditMedia({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  const id = Number((await params).id);
  const [m] = await db
    .select({ id: schema.media.id, url: schema.media.url, filename: schema.media.filename, alt: schema.media.alt, title: schema.media.title, caption: schema.media.caption, mime: schema.media.mime, size: schema.media.size, width: schema.media.width, height: schema.media.height, createdAt: schema.media.createdAt, stored: schema.media.data })
    .from(schema.media)
    .where(eq(schema.media.id, id))
    .limit(1);
  if (!m) notFound();
  const { message } = await searchParams;
  return (
    <div>
      <Heading title="Edit Media" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      {message && <Notice>{message}</Notice>}
      <div className="wp-editor-grid">
        <div className="min-w-0">
          {m.mime.startsWith("image/") && m.mime !== "image/svg+xml" && m.mime !== "image/gif" ? (
            <ImageEditor id={m.id} url={m.url} stored={!!m.stored} />
          ) : (
            <a href={m.url} target="_blank">{m.filename}</a>
          )}
          <form action={updateMedia.bind(null, m.id)} id="media-form" className="wp-postbox mt-5">
            <h2>Details</h2>
            <div className="inside space-y-3">
              <label className="flex flex-col gap-1 font-semibold">
                Alternative Text
                <textarea name="alt" rows={2} defaultValue={m.alt} className="large-text font-normal" />
                <span className="description font-normal">Describe the purpose of the image. Leave empty if it is purely decorative.</span>
              </label>
              <label className="flex flex-col gap-1 font-semibold">Title<input type="text" name="title" defaultValue={m.title} className="large-text font-normal" /></label>
              <label className="flex flex-col gap-1 font-semibold">Caption<textarea name="caption" rows={2} defaultValue={m.caption} className="large-text font-normal" /></label>
              <label className="flex flex-col gap-1 font-semibold">File URL<input type="text" readOnly value={m.url} className="large-text font-normal" /></label>
            </div>
          </form>
        </div>
        <aside>
          <div className="wp-postbox">
            <h2>Save</h2>
            <div className="misc">
              <div>Uploaded on: <strong>{fmtDate(m.createdAt)}</strong></div>
              <div>File name: <strong className="break-all">{m.filename}</strong></div>
              <div>File type: <strong>{m.mime}</strong></div>
              {m.size > 0 && <div>File size: <strong>{Math.round(m.size / 1024)} KB</strong></div>}
              {m.width && <div>Dimensions: <strong>{m.width} by {m.height} pixels</strong></div>}
            </div>
            <div className="major">
              <form action={deleteMedia.bind(null, m.id)}>
                <button className="wp-link-delete">Delete permanently</button>
              </form>
              <button form="media-form" className="wp-btn wp-btn-primary">Update</button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
