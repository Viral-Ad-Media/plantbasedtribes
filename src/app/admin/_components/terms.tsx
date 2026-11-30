import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { bulkTerms, deleteCategory, deleteTag, saveCategory, saveTag } from "../categories/actions";
import { CheckAll } from "./posts-table-client";
import { Heading, Notice } from "./ui";

type Msg = { message?: string; error?: string; s?: string };

export async function TermsScreen({ kind, msg }: { kind: "category" | "tag"; msg: Msg }) {
  const isCat = kind === "category";
  const q = (msg.s ?? "").toLowerCase();
  const rows = isCat
    ? (
        await db
          .select({ id: schema.category.id, name: schema.category.name, slug: schema.category.slug, path: schema.category.path, description: schema.category.description, n: count(schema.postCategory.postId) })
          .from(schema.category)
          .leftJoin(schema.postCategory, eq(schema.postCategory.categoryId, schema.category.id))
          .groupBy(schema.category.id)
          .orderBy(schema.category.path)
      ).map((r) => ({ ...r, depth: r.path.split("/").length - 1, link: `/category/${r.path}` }))
    : (
        await db
          .select({ id: schema.tag.id, name: schema.tag.name, slug: schema.tag.slug, description: schema.tag.description, n: count(schema.postTag.postId) })
          .from(schema.tag)
          .leftJoin(schema.postTag, eq(schema.postTag.tagId, schema.tag.id))
          .groupBy(schema.tag.id)
          .orderBy(schema.tag.name)
      ).map((r) => ({ ...r, path: r.slug, depth: 0, link: `/tag/${r.slug}` }));
  const list = q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.slug.includes(q)) : rows;
  const parents = isCat ? rows : [];
  const label = isCat ? "Categories" : "Tags";
  const one = isCat ? "Category" : "Tag";

  return (
    <div>
      <Heading title={label} />
      {msg.message && <Notice>{msg.message}</Notice>}
      {msg.error && <Notice type="error">{msg.error}</Notice>}
      <form className="flex justify-end gap-1.5">
        <input type="search" name="s" defaultValue={msg.s} aria-label={`Search ${label}`} />
        <button className="wp-btn">Search {label}</button>
      </form>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <h2 className="text-[1.3em] font-semibold text-[#1d2327]">Add New {one}</h2>
          <form action={isCat ? saveCategory.bind(null, null) : saveTag.bind(null, null)} className="mt-3 space-y-4">
            <label className="flex flex-col gap-1">
              Name <input type="text" name="name" required className="large-text" />
              <span className="description">The name is how it appears on your site.</span>
            </label>
            <label className="flex flex-col gap-1">
              Slug <input type="text" name="slug" className="large-text" />
              <span className="description">The “slug” is the URL-friendly version of the name.</span>
            </label>
            {isCat && (
              <label className="flex flex-col gap-1">
                Parent Category
                <select name="parent" defaultValue="">
                  <option value="">None</option>
                  {parents.map((c) => (
                    <option key={c.id} value={c.path}>{"   ".repeat(c.depth)}{c.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1">
              Description <textarea name="description" rows={4} className="large-text" />
            </label>
            <button className="wp-btn wp-btn-primary">Add New {one}</button>
          </form>
        </div>
        <form action={bulkTerms}>
          <input type="hidden" name="kind" value={kind} />
          <div className="wp-tablenav">
            <div className="actions">
              <select name="action" aria-label="Bulk actions" defaultValue="">
                <option value="">Bulk actions</option>
                <option value="delete">Delete</option>
              </select>
              <button className="wp-btn">Apply</button>
            </div>
            <div className="pages">{list.length} items</div>
          </div>
          <table className="wp-table">
            <thead>
              <tr>
                <td className="check-column"><CheckAll /></td>
                <th>Name</th>
                <th className="hide-mobile">Description</th>
                <th>Slug</th>
                <th>Count</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <th className="check-column"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.name}`} /></th>
                  <td className="column-primary">
                    <strong>
                      {"— ".repeat(r.depth)}
                      <Link className="row-title" href={`/admin/${isCat ? "categories" : "tags"}/${r.id}`}>{r.name}</Link>
                    </strong>
                    <div className="row-actions">
                      <span><Link href={`/admin/${isCat ? "categories" : "tags"}/${r.id}`}>Edit</Link></span>
                      <span className="trash"><button formAction={isCat ? deleteCategory.bind(null, r.id) : deleteTag.bind(null, r.id)}>Delete</button></span>
                      <span><Link href={r.link} target="_blank">View</Link></span>
                    </div>
                  </td>
                  <td className="hide-mobile">{r.description || <span aria-hidden>—</span>}</td>
                  <td>{r.slug}</td>
                  <td><Link href={`/admin/posts?${isCat ? `cat=${r.id}` : `tag=${r.slug}`}`}>{r.n}</Link></td>
                </tr>
              ))}
              {!list.length && <tr className="no-items"><td colSpan={5}>No {label.toLowerCase()} found.</td></tr>}
            </tbody>
          </table>
          {isCat && <p className="description mt-3">Deleting a category does not delete its posts. Sub-categories move up a level.</p>}
        </form>
      </div>
    </div>
  );
}

export async function TermEdit({ kind, id, error }: { kind: "category" | "tag"; id: number; error?: string }) {
  const isCat = kind === "category";
  const [row] = isCat
    ? await db.select().from(schema.category).where(eq(schema.category.id, id)).limit(1)
    : await db.select().from(schema.tag).where(eq(schema.tag.id, id)).limit(1);
  if (!row) return <p>Not found.</p>;
  const parents = isCat ? await db.select().from(schema.category).orderBy(schema.category.path) : [];
  const cat = row as typeof schema.category.$inferSelect;
  return (
    <div>
      <Heading title={`Edit ${isCat ? "Category" : "Tag"}`} />
      {error && <Notice type="error">{error}</Notice>}
      <form action={isCat ? saveCategory.bind(null, id) : saveTag.bind(null, id)}>
        <table className="wp-form-table">
          <tbody>
            <tr><th><label htmlFor="name">Name</label></th><td><input id="name" type="text" name="name" defaultValue={row.name} required className="regular-text" /></td></tr>
            <tr><th><label htmlFor="slug">Slug</label></th><td><input id="slug" type="text" name="slug" defaultValue={row.slug} className="regular-text" />{isCat && <p className="description">Changing the slug changes the category&apos;s URL. Add a redirect in SEO → Redirections if it was already indexed.</p>}</td></tr>
            {isCat && (
              <tr>
                <th><label htmlFor="parent">Parent Category</label></th>
                <td>
                  <select id="parent" name="parent" defaultValue={cat.parentPath ?? ""}>
                    <option value="">None</option>
                    {parents.filter((c) => c.id !== id && !c.path.startsWith(`${cat.path}/`)).map((c) => (
                      <option key={c.id} value={c.path}>{"   ".repeat(c.path.split("/").length - 1)}{c.name}</option>
                    ))}
                  </select>
                </td>
              </tr>
            )}
            <tr><th><label htmlFor="description">Description</label></th><td><textarea id="description" name="description" rows={5} defaultValue={row.description ?? ""} className="large-text" /></td></tr>
          </tbody>
        </table>
        <div className="flex items-center gap-4">
          <button className="wp-btn wp-btn-primary">Update</button>
          <button className="wp-link-delete" formAction={isCat ? deleteCategory.bind(null, id) : deleteTag.bind(null, id)}>Delete</button>
        </div>
      </form>
    </div>
  );
}
