import Link from "next/link";
import { asc, count, eq, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin, ROLES } from "@/lib/auth";
import { redirect } from "next/navigation";
import { bulkUsers } from "./actions";
import { CheckAll } from "../_components/posts-table-client";
import { Heading, Notice } from "../_components/ui";

export const metadata = { title: "Users" };

export default async function Users({ searchParams }: { searchParams: Promise<{ role?: string; s?: string; message?: string }> }) {
  const me = await requireAdmin();
  if (!me) redirect("/admin");
  const { role, s, message } = await searchParams;
  const term = s ? `%${s.replace(/[%_]/g, "")}%` : null;
  const [rows, counts] = await Promise.all([
    db
      .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role, posts: count(schema.post.id) })
      .from(schema.user)
      .leftJoin(schema.post, eq(schema.post.authorId, schema.user.id))
      .where(role && role in ROLES ? eq(schema.user.role, role) : term ? or(ilike(schema.user.email, term), ilike(schema.user.name, term)) : undefined)
      .groupBy(schema.user.id)
      .orderBy(asc(schema.user.name)),
    db.select({ role: schema.user.role, n: count() }).from(schema.user).groupBy(schema.user.role),
  ]);
  const total = counts.reduce((a, c) => a + c.n, 0);
  return (
    <div>
      <Heading title="Users" action={{ href: "/admin/users/new", label: "Add New User" }} />
      {message && <Notice>{message}</Notice>}
      <ul className="wp-subsubsub">
        <li><Link href="/admin/users" className={!role ? "current" : ""}>All <span className="count">({total})</span></Link></li>
        {Object.entries(ROLES).filter(([r]) => counts.some((c) => c.role === r)).map(([r, label]) => (
          <li key={r}><Link href={`?role=${r}`} className={role === r ? "current" : ""}>{label} <span className="count">({counts.find((c) => c.role === r)?.n})</span></Link></li>
        ))}
      </ul>
      <form className="flex justify-end gap-1.5">
        <input type="search" name="s" defaultValue={s} aria-label="Search users" />
        <button className="wp-btn">Search Users</button>
      </form>
      <form action={bulkUsers}>
        <div className="wp-tablenav">
          <div className="actions">
            <select name="action" defaultValue="" aria-label="Bulk actions">
              <option value="">Bulk actions</option>
              <option value="delete">Delete</option>
            </select>
            <button className="wp-btn">Apply</button>
            <select name="new_role" defaultValue="" aria-label="Change role to">
              <option value="">Change role to…</option>
              {Object.entries(ROLES).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
            </select>
            <button className="wp-btn">Change</button>
          </div>
          <div className="pages">{rows.length} items</div>
        </div>
        <table className="wp-table">
          <thead><tr><td className="check-column"><CheckAll /></td><th>Name</th><th>Email</th><th>Role</th><th>Posts</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <th className="check-column">{u.id !== me.user.id && <input type="checkbox" name="ids" value={u.id} aria-label={`Select ${u.name}`} />}</th>
                <td className="column-primary">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 place-items-center rounded-sm bg-[#dcdcde] font-semibold uppercase text-[#50575e]">{u.name.slice(0, 1)}</span>
                    <div>
                      <Link className="row-title" href={u.id === me.user.id ? "/admin/profile" : `/admin/users/${u.id}`}>{u.name}</Link>
                      <div className="row-actions"><span><Link href={u.id === me.user.id ? "/admin/profile" : `/admin/users/${u.id}`}>Edit</Link></span></div>
                    </div>
                  </div>
                </td>
                <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
                <td>{ROLES[u.role as keyof typeof ROLES] ?? u.role}</td>
                <td><Link href={`/admin/posts`}>{u.posts}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
      <h2 className="wp-section">What each role can do</h2>
      <ul className="ml-5 list-disc space-y-1">
        <li><strong>Administrator</strong>: everything, including users, settings, menus and import/export.</li>
        <li><strong>Editor</strong>: write, edit and publish any post or page; manage categories, tags, media, products and redirects.</li>
        <li><strong>Author</strong>: write, edit and publish their own posts.</li>
        <li><strong>Contributor</strong>: write their own posts and submit them for review, but can&apos;t publish.</li>
        <li><strong>Subscriber</strong>: a site account with no dashboard access.</li>
      </ul>
    </div>
  );
}
