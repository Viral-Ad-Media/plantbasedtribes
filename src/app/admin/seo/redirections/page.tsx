import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { deleteRedirect, saveRedirect, toggleRedirect } from "../actions";
import { Heading, Notice, fmtDate } from "../../_components/ui";

export const metadata = { title: "Redirections" };

export default async function Redirections({ searchParams }: { searchParams: Promise<{ message?: string; error?: string; edit?: string }> }) {
  const { message, error, edit } = await searchParams;
  const rows = await db.select().from(schema.redirect).orderBy(desc(schema.redirect.createdAt));
  const editing = rows.find((r) => String(r.id) === edit);
  return (
    <div>
      <Heading title="Redirections" />
      {message && <Notice>{message}</Notice>}
      {error && <Notice type="error">{error}</Notice>}
      <form action={saveRedirect.bind(null, editing?.id ?? null)} className="wp-postbox">
        <h2>{editing ? "Edit redirect" : "Add New Redirect"}</h2>
        <div className="inside grid items-end gap-3 md:grid-cols-[1fr_1fr_160px_auto]">
          <label className="flex flex-col gap-1">Source URL<input type="text" name="source" placeholder="/old-post-url" defaultValue={editing?.source} required /></label>
          <label className="flex flex-col gap-1">Destination URL<input type="text" name="destination" placeholder="/new-post-url or https://…" defaultValue={editing?.destination} /></label>
          <label className="flex flex-col gap-1">
            Type
            <select name="code" defaultValue={editing?.code ?? 301}>
              <option value={301}>301 Permanent</option>
              <option value={302}>302 Temporary</option>
              <option value={307}>307 Temporary</option>
              <option value={308}>308 Permanent</option>
              <option value={410}>410 Content deleted</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button className="wp-btn wp-btn-primary">{editing ? "Update Redirect" : "Add Redirect"}</button>
            {editing && <Link href="/admin/seo/redirections" className="wp-btn">Cancel</Link>}
          </div>
        </div>
        <p className="description px-3 pb-3">Redirects apply to the public site within a minute of saving. Use 301 when a post has moved for good, so search engines pass its ranking to the new URL.</p>
      </form>
      <table className="wp-table">
        <thead><tr><th>Source</th><th>Destination</th><th>Type</th><th>Hits</th><th className="hide-mobile">Last hit</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="column-primary">
                <strong>{r.source}</strong>
                <div className="row-actions">
                  <span><Link href={`?edit=${r.id}`}>Edit</Link></span>
                  <span><form action={toggleRedirect.bind(null, r.id, !r.enabled)} className="inline"><button>{r.enabled ? "Deactivate" : "Activate"}</button></form></span>
                  <span className="trash"><form action={deleteRedirect.bind(null, r.id)} className="inline"><button>Delete</button></form></span>
                </div>
              </td>
              <td className="break-all">{r.code === 410 ? "—" : r.destination}</td>
              <td>{r.code}</td>
              <td>{r.hits}</td>
              <td className="hide-mobile">{r.lastHitAt ? fmtDate(r.lastHitAt) : "—"}</td>
              <td>{r.enabled ? <span className="seo-badge good">Active</span> : <span className="seo-badge none">Inactive</span>}</td>
            </tr>
          ))}
          {!rows.length && <tr className="no-items"><td colSpan={6}>No redirects yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
