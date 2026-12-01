import Link from "next/link";
import { and, avg, count, desc, eq, gte, isNull, lt, ne, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { getSeoSettings } from "@/lib/settings";
import { Heading, SeoBadge, fmtDate } from "./_components/ui";
import { quickDraft } from "./quick-draft";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const session = (await requireStaff())!;
  const { message } = await searchParams;
  const seo = await getSeoSettings();
  const { post } = schema;
  const live = and(eq(post.type, "post"), eq(post.status, "published"));
  const [[posts], [pages], [cats], [tags], [users], [media], [products], [good], [poor], [avgScore], drafts, recent, worst] = await Promise.all([
    db.select({ n: count() }).from(post).where(and(eq(post.type, "post"), ne(post.status, "trash"))),
    db.select({ n: count() }).from(post).where(and(eq(post.type, "page"), ne(post.status, "trash"))),
    db.select({ n: count() }).from(schema.category),
    db.select({ n: count() }).from(schema.tag),
    db.select({ n: count() }).from(schema.user),
    db.select({ n: count() }).from(schema.media),
    db.select({ n: count() }).from(schema.product),
    db.select({ n: count() }).from(post).where(and(live, gte(post.seoScore, seo.publishThreshold))),
    db.select({ n: count() }).from(post).where(and(eq(post.type, "post"), ne(post.status, "trash"), or(lt(post.seoScore, seo.publishThreshold), isNull(post.seoScore)))),
    db.select({ v: avg(post.seoScore) }).from(post).where(and(eq(post.type, "post"), ne(post.status, "trash"))),
    db.select().from(post).where(and(eq(post.status, "draft"), eq(post.authorId, session.user.id))).orderBy(desc(post.updatedAt)).limit(5),
    db.select().from(post).where(live).orderBy(desc(post.publishedAt)).limit(6),
    db.select().from(post).where(and(eq(post.type, "post"), ne(post.status, "trash"))).orderBy(post.seoScore).limit(5),
  ]);
  const average = Math.round(Number(avgScore.v ?? 0));

  return (
    <div>
      <Heading title="Dashboard" />
      {message && <div className="wp-notice wp-notice-success"><p>{message}</p></div>}
      <div className="wp-welcome">
        <h2 className="text-[21px] font-normal text-[#1d2327]">Welcome back, {session.user.name}!</h2>
        <p className="mt-1 text-[16px] text-[#646970]">Every post needs an SEO score of {seo.publishThreshold}+ before it can be published.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/admin/posts/new" className="wp-btn wp-btn-primary wp-btn-lg">Write a new post</Link>
          <Link href="/admin/seo" className="wp-btn wp-btn-lg">Open the SEO audit</Link>
          <Link href="/" target="_blank" className="wp-btn wp-btn-lg">View your site</Link>
        </div>
      </div>

      <div className="wp-dash">
        <div className="wp-postbox">
          <h2>At a Glance</h2>
          <div className="inside grid grid-cols-2 gap-y-2.5 text-[13px]">
            <Link href="/admin/posts">📝 {posts.n} Posts</Link>
            <Link href="/admin/pages">📄 {pages.n} Pages</Link>
            <Link href="/admin/categories">🗂 {cats.n} Categories</Link>
            <Link href="/admin/tags">🏷 {tags.n} Tags</Link>
            <Link href="/admin/media">🖼 {media.n} Media files</Link>
            <Link href="/admin/products">🛒 {products.n} Products</Link>
            {session.role === "admin" && <Link href="/admin/users">👤 {users.n} Users</Link>}
          </div>
        </div>

        <div className="wp-postbox">
          <h2>SEO Overview</h2>
          <div className="inside">
            <div className="flex items-center gap-4">
              <div className={`seo-ring ${average >= seo.publishThreshold ? "good" : average >= 50 ? "ok" : "bad"}`} style={{ ["--p" as string]: average }}>
                <span>{average}</span>
              </div>
              <div className="text-[13px] leading-6">
                <div>Average score across all posts</div>
                <div><span className="seo-badge good">{good.n}</span> published and passing</div>
                <div><span className={`seo-badge ${poor.n ? "bad" : "good"}`}>{poor.n}</span> below {seo.publishThreshold} or not analysed</div>
              </div>
            </div>
            <h3 className="mt-4 mb-1 text-[13px] font-semibold">Lowest scores</h3>
            <ul>
              {worst.map((p) => (
                <li key={p.id} className="flex items-center justify-between border-b border-[#f0f0f1] py-1.5">
                  <Link href={`/admin/posts/${p.id}`}>{p.title}</Link>
                  <SeoBadge score={p.seoScore} threshold={seo.publishThreshold} />
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="wp-postbox">
          <h2>Quick Draft</h2>
          <form action={quickDraft} className="inside space-y-2">
            <label className="flex flex-col gap-1">Title<input type="text" name="title" required /></label>
            <label className="flex flex-col gap-1">
              Content
              <textarea name="content" rows={4} placeholder="What's on your mind?" />
            </label>
            <button className="wp-btn wp-btn-primary">Save Draft</button>
          </form>
          {drafts.length > 0 && (
            <div className="border-t border-[#dcdcde] px-3 py-2">
              <h3 className="mb-1 text-[13px] font-semibold">Your Recent Drafts</h3>
              {drafts.map((d) => (
                <p key={d.id} className="py-0.5">
                  <Link href={`/admin/posts/${d.id}`}>{d.title}</Link> <span className="text-[#646970]">{fmtDate(d.updatedAt)}</span>
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="wp-postbox">
          <h2>Activity</h2>
          <div className="inside">
            <h3 className="mb-1 text-[13px] font-semibold text-[#646970]">Recently Published</h3>
            <ul>
              {recent.map((p) => (
                <li key={p.id} className="grid grid-cols-[110px_1fr] gap-2 py-1">
                  <span className="text-[#646970]">{fmtDate(p.publishedAt)}</span>
                  <Link href={`/admin/posts/${p.id}`}>{p.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
