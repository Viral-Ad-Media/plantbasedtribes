import Link from "next/link";
import { desc, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { deleteProduct } from "./actions";
import { Heading, Notice } from "../_components/ui";

export const metadata = { title: "Affiliate Products" };

export default async function Products({ searchParams }: { searchParams: Promise<{ message?: string; s?: string }> }) {
  const { message, s } = await searchParams;
  const term = s ? `%${s.replace(/[%_]/g, "")}%` : null;
  const rows = await db
    .select()
    .from(schema.product)
    .where(term ? or(ilike(schema.product.name, term), ilike(schema.product.url, term)) : undefined)
    .orderBy(desc(schema.product.updatedAt));
  const posts = await db.select({ id: schema.post.id, title: schema.post.title, content: schema.post.content }).from(schema.post);
  const usage = (id: number) => posts.filter((p) => new RegExp(`\\[product[^\\]]*id\\s*=\\s*["“]?${id}\\b`).test(p.content));
  return (
    <div>
      <Heading title="Affiliate Products" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      {message && <Notice>{message}</Notice>}
      <p className="description">
        Design a product block once, then drop it into any post with the <strong>+ Product</strong> button in the editor (it inserts{" "}
        <code>[product id=&quot;N&quot;]</code>). Links go through <code>/go/N</code> so clicks are counted.
      </p>
      <form className="mt-2 flex justify-end gap-1.5">
        <input type="search" name="s" defaultValue={s} aria-label="Search products" />
        <button className="wp-btn">Search Products</button>
      </form>
      <table className="wp-table mt-3">
        <thead>
          <tr><th>Product</th><th className="hide-mobile">Shortcode</th><th className="hide-mobile">Layout</th><th>Clicks</th><th className="hide-mobile">Used in</th></tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const used = usage(p.id);
            return (
              <tr key={p.id}>
                <td className="column-primary">
                  <div className="flex gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.image && <img src={p.image} alt="" className="size-12 object-contain" />}
                    <div>
                      <Link className="row-title" href={`/admin/products/${p.id}`}>{p.name}</Link>
                      <div className="row-actions">
                        <span><Link href={`/admin/products/${p.id}`}>Edit</Link></span>
                        <span><a href={p.url} target="_blank" rel="noopener">Open link</a></span>
                        <span className="trash"><form action={deleteProduct.bind(null, p.id)} className="inline"><button>Delete</button></form></span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="hide-mobile"><code>[product id=&quot;{p.id}&quot;]</code></td>
                <td className="hide-mobile capitalize">{p.layout}</td>
                <td>{p.clicks}</td>
                <td className="hide-mobile">
                  {used.length ? used.map((u, i) => <span key={u.id}>{i > 0 && ", "}<Link href={`/admin/posts/${u.id}`}>{u.title}</Link></span>) : "—"}
                </td>
              </tr>
            );
          })}
          {!rows.length && <tr className="no-items"><td colSpan={5}>No products yet. <Link href="/admin/products/new">Add your first product</Link>.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
