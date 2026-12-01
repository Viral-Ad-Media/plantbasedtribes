import Link from "next/link";
import { desc, ilike } from "drizzle-orm";
import { db, schema } from "@/db";
import { Heading, Notice, fmtDate } from "../_components/ui";

export const metadata = { title: "Media Library" };

export default async function MediaLibrary({ searchParams }: { searchParams: Promise<{ s?: string; mode?: string; message?: string; filter?: string }> }) {
  const { s, mode, message, filter } = await searchParams;
  let rows = await db
    .select({ id: schema.media.id, url: schema.media.url, filename: schema.media.filename, alt: schema.media.alt, title: schema.media.title, mime: schema.media.mime, size: schema.media.size, createdAt: schema.media.createdAt })
    .from(schema.media)
    .where(s ? ilike(schema.media.filename, `%${s.replace(/[%_]/g, "")}%`) : undefined)
    .orderBy(desc(schema.media.createdAt), desc(schema.media.id));
  if (filter === "noalt") rows = rows.filter((r) => !r.alt);
  const missing = rows.filter((r) => !r.alt && r.mime.startsWith("image/")).length;
  return (
    <div>
      <Heading title="Media Library" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      {message && <Notice>{message}</Notice>}
      {missing > 0 && filter !== "noalt" && (
        <Notice type="warning">
          {missing} image{missing === 1 ? " has" : "s have"} no alt text, which hurts accessibility and image SEO. <Link href="?filter=noalt">Show them</Link>
        </Notice>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#c3c4c7] bg-white px-3 py-2">
        <div className="flex items-center gap-2">
          <Link href={`?mode=grid${s ? `&s=${s}` : ""}`} aria-label="Grid view" className={`wp-btn wp-btn-sm ${mode !== "list" ? "wp-btn-primary" : ""}`}>▦</Link>
          <Link href={`?mode=list${s ? `&s=${s}` : ""}`} aria-label="List view" className={`wp-btn wp-btn-sm ${mode === "list" ? "wp-btn-primary" : ""}`}>☰</Link>
          <Link href="?" className="ml-2">All media items</Link>
          <Link href="?filter=noalt">Missing alt text</Link>
        </div>
        <form className="flex gap-1.5">
          <input type="search" name="s" defaultValue={s} placeholder="Search media" aria-label="Search media" />
        </form>
      </div>
      {mode === "list" ? (
        <table className="wp-table mt-3">
          <thead><tr><th>File</th><th className="hide-mobile">Alt text</th><th className="hide-mobile">Size</th><th>Date</th></tr></thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="column-primary">
                  <div className="flex gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {m.mime.startsWith("image/") && <img src={m.url} alt="" className="size-14 object-cover" loading="lazy" />}
                    <div>
                      <Link className="row-title" href={`/admin/media/${m.id}`}>{m.title || m.filename}</Link>
                      <div className="text-[#646970]">{m.filename}</div>
                    </div>
                  </div>
                </td>
                <td className="hide-mobile">{m.alt || <span className="seo-badge bad">Missing</span>}</td>
                <td className="hide-mobile">{m.size ? `${Math.round(m.size / 1024)} KB` : "In /public"}</td>
                <td>{fmtDate(m.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="wp-media-grid">
          {rows.map((m) => (
            <Link key={m.id} href={`/admin/media/${m.id}`} title={m.filename}>
              {m.mime.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt={m.alt} loading="lazy" />
              ) : (
                <span className="grid h-full place-items-center p-2 text-center">{m.filename}</span>
              )}
              {!m.alt && m.mime.startsWith("image/") && <span className="missing-alt">No alt</span>}
            </Link>
          ))}
        </div>
      )}
      {!rows.length && <p className="mt-6">No media files found.</p>}
    </div>
  );
}
