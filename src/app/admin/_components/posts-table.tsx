import Link from "next/link";
import { and, asc, count, desc, eq, ilike, inArray, isNull, lt, ne, or, gte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { canEditOthers, requireStaff } from "@/lib/auth";
import { getGeneralSettings, getSeoSettings } from "@/lib/settings";
import { getAllCategories } from "@/lib/content";
import { bulkPosts } from "../posts/actions";
import { BulkBar, CheckAll } from "./posts-table-client";
import { Heading, Notice, Pagination, SeoBadge, fmtDate } from "./ui";

export type ListParams = { post_status?: string; s?: string; cat?: string; tag?: string; seo?: string; paged?: string; orderby?: string; order?: string; author?: string; message?: string };

const STATUS_LABEL: Record<string, string> = { draft: "Draft", pending: "Pending", published: "Published", trash: "Trash" };

export async function PostsTable({ type, params }: { type: "post" | "page"; params: ListParams }) {
  const session = (await requireStaff())!;
  const [general, seo, categories] = await Promise.all([getGeneralSettings(), getSeoSettings(), getAllCategories()]);
  const { post } = schema;
  const base = `/admin/${type}s`;
  const status = params.post_status && STATUS_LABEL[params.post_status] ? params.post_status : "all";
  const mine = params.author === "me";

  const filters: SQL[] = [eq(post.type, type)];
  if (status === "all") filters.push(ne(post.status, "trash"));
  else filters.push(eq(post.status, status));
  if (mine || !canEditOthers(session.role)) filters.push(eq(post.authorId, session.user.id));
  if (params.s) {
    const term = `%${params.s.replace(/[%_]/g, "")}%`;
    filters.push(or(ilike(post.title, term), ilike(post.content, term), ilike(post.focusKeyword, term))!);
  }
  if (params.cat) {
    filters.push(inArray(post.id, db.select({ id: schema.postCategory.postId }).from(schema.postCategory).where(eq(schema.postCategory.categoryId, Number(params.cat)))));
  }
  if (params.tag) {
    filters.push(
      inArray(
        post.id,
        db.select({ id: schema.postTag.postId }).from(schema.postTag).innerJoin(schema.tag, eq(schema.tag.id, schema.postTag.tagId)).where(eq(schema.tag.slug, params.tag)),
      ),
    );
  }
  if (params.seo === "good") filters.push(gte(post.seoScore, seo.publishThreshold));
  if (params.seo === "poor") filters.push(or(lt(post.seoScore, seo.publishThreshold), isNull(post.seoScore))!);
  if (params.seo === "nokw") filters.push(or(isNull(post.focusKeyword), eq(post.focusKeyword, ""))!);

  const where = and(...filters);
  const per = general.postsPerPage;
  const page = Math.max(1, Number(params.paged) || 1);
  const dir = params.order === "asc" ? asc : desc;
  const orderCol = params.orderby === "title" ? post.title : params.orderby === "seo" ? post.seoScore : post.publishedAt;

  const [rows, [{ n: total }], counts] = await Promise.all([
    db
      .select({
        id: post.id,
        title: post.title,
        slug: post.slug,
        status: post.status,
        publishedAt: post.publishedAt,
        updatedAt: post.updatedAt,
        seoScore: post.seoScore,
        focusKeyword: post.focusKeyword,
        authorName: schema.user.name,
        authorId: post.authorId,
      })
      .from(post)
      .leftJoin(schema.user, eq(schema.user.id, post.authorId))
      .where(where)
      .orderBy(params.orderby === "seo" ? sql`${orderCol} ${sql.raw(params.order === "asc" ? "asc" : "desc")} nulls first` : dir(orderCol), desc(post.id))
      .limit(per)
      .offset((page - 1) * per),
    db.select({ n: count() }).from(post).where(where),
    db
      .select({ status: post.status, n: count() })
      .from(post)
      .where(and(eq(post.type, type), canEditOthers(session.role) ? sql`true` : eq(post.authorId, session.user.id)))
      .groupBy(post.status),
  ]);
  const ids = rows.map((r) => r.id);
  const [catLinks, tagLinks] = ids.length
    ? await Promise.all([
        db
          .select({ postId: schema.postCategory.postId, id: schema.category.id, name: schema.category.name })
          .from(schema.postCategory)
          .innerJoin(schema.category, eq(schema.category.id, schema.postCategory.categoryId))
          .where(inArray(schema.postCategory.postId, ids)),
        db
          .select({ postId: schema.postTag.postId, slug: schema.tag.slug, name: schema.tag.name })
          .from(schema.postTag)
          .innerJoin(schema.tag, eq(schema.tag.id, schema.postTag.tagId))
          .where(inArray(schema.postTag.postId, ids)),
      ])
    : [[], []];

  const countOf = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const allCount = counts.filter((c) => c.status !== "trash").reduce((a, c) => a + c.n, 0);
  const pages = Math.max(1, Math.ceil(total / per));
  const qs = (over: Partial<ListParams>) => {
    const merged = { ...params, ...over, message: undefined };
    const q = new URLSearchParams(Object.entries(merged).filter(([, v]) => v) as [string, string][]).toString();
    return q ? `${base}?${q}` : base;
  };
  const sortLink = (col: string, label: string) => {
    const active = params.orderby === col || (!params.orderby && col === "date");
    const nextOrder = active && params.order !== "asc" ? "asc" : "desc";
    return (
      <Link href={qs({ orderby: col, order: nextOrder, paged: undefined })}>
        {label} {active ? (params.order === "asc" ? "▲" : "▼") : ""}
      </Link>
    );
  };
  const back = qs({});
  const isTrash = status === "trash";
  const label = type === "page" ? "Pages" : "Posts";

  return (
    <div>
      <Heading title={label} action={{ href: `${base}/new`, label: `Add New ${type === "page" ? "Page" : "Post"}` }}>
        {params.s && <span className="wp-subtitle">Search results for: <strong>{params.s}</strong></span>}
      </Heading>
      {params.message && <Notice>{params.message}</Notice>}

      <ul className="wp-subsubsub">
        <li>
          <Link href={qs({ post_status: undefined, paged: undefined, author: undefined })} className={status === "all" && !mine ? "current" : ""}>
            All <span className="count">({allCount})</span>
          </Link>
        </li>
        {canEditOthers(session.role) && (
          <li>
            <Link href={qs({ author: "me", post_status: undefined, paged: undefined })} className={mine ? "current" : ""}>
              Mine
            </Link>
          </li>
        )}
        {(["published", "draft", "pending", "trash"] as const)
          .filter((s) => countOf(s))
          .map((s) => (
            <li key={s}>
              <Link href={qs({ post_status: s, paged: undefined })} className={status === s ? "current" : ""}>
                {s === "draft" ? "Drafts" : STATUS_LABEL[s]} <span className="count">({countOf(s)})</span>
              </Link>
            </li>
          ))}
      </ul>

      <form action={base} className="mt-2 flex justify-end gap-1.5">
        {status !== "all" && <input type="hidden" name="post_status" value={status} />}
        <label className="sr-only" htmlFor="post-search">Search {label}</label>
        <input id="post-search" type="search" name="s" defaultValue={params.s} />
        <button className="wp-btn">Search {label}</button>
      </form>

      <form action={bulkPosts} id="posts-filter">
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="back" value={back} />
        <div className="wp-tablenav">
          <div className="actions">
            <BulkBar isTrash={isTrash} type={type} categories={categories.map((c) => ({ id: c.id, name: c.name, depth: c.path.split("/").length - 1 }))} />
          </div>
          <div className="actions">
            {type === "post" && (
              <FilterForm params={params} categories={categories.map((c) => ({ id: c.id, name: c.name, depth: c.path.split("/").length - 1 }))} threshold={seo.publishThreshold} base={base} />
            )}
          </div>
          <Pagination page={page} pages={pages} total={total} href={(p) => qs({ paged: String(p) })} />
        </div>

        <table className="wp-table">
          <thead>
            <tr>
              <td className="check-column"><CheckAll /></td>
              <th className="column-primary">{sortLink("title", "Title")}</th>
              <th className="hide-mobile">Author</th>
              {type === "post" && <th className="hide-mobile">Categories</th>}
              {type === "post" && <th className="hide-mobile">Tags</th>}
              <th>{sortLink("seo", "SEO Details")}</th>
              <th className="hide-mobile">{sortLink("date", "Date")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr className="no-items">
                <td colSpan={7}>No {label.toLowerCase()} found{isTrash ? " in Trash" : ""}.</td>
              </tr>
            )}
            {rows.map((r) => {
              const cats = catLinks.filter((c) => c.postId === r.id);
              const tags = tagLinks.filter((t) => t.postId === r.id);
              return (
                <tr key={r.id}>
                  <th scope="row" className="check-column">
                    <input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.title}`} />
                  </th>
                  <td className="column-primary">
                    <strong>
                      {isTrash ? (
                        <span>{r.title}</span>
                      ) : (
                        <Link className="row-title" href={`/admin/posts/${r.id}`}>
                          {r.title}
                        </Link>
                      )}
                      {status === "all" && r.status !== "published" && <span className="post-state"> — {STATUS_LABEL[r.status]}</span>}
                    </strong>
                    <div className="row-actions">
                      {isTrash ? (
                        <>
                          <span><button name="action" value="restore" form={`row-${r.id}`}>Restore</button></span>
                          <span className="trash"><button name="action" value="delete" form={`row-${r.id}`}>Delete Permanently</button></span>
                        </>
                      ) : (
                        <>
                          <span><Link href={`/admin/posts/${r.id}`}>Edit</Link></span>
                          <span><Link href={`/admin/posts/${r.id}/revisions`}>Revisions</Link></span>
                          <span className="trash"><button name="action" value="trash" form={`row-${r.id}`}>Trash</button></span>
                          <span>
                            <Link href={r.status === "published" ? `/${r.slug}` : `/${r.slug}?preview=1`} target="_blank">
                              {r.status === "published" ? "View" : "Preview"}
                            </Link>
                          </span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="hide-mobile">
                    <Link href={qs({ author: r.authorId === session.user.id ? "me" : undefined })}>{r.authorName ?? "—"}</Link>
                  </td>
                  {type === "post" && (
                    <td className="hide-mobile">
                      {cats.length
                        ? cats.map((c, i) => (
                            <span key={c.id}>
                              {i > 0 && ", "}
                              <Link href={qs({ cat: String(c.id), paged: undefined })}>{c.name}</Link>
                            </span>
                          ))
                        : "—"}
                    </td>
                  )}
                  {type === "post" && (
                    <td className="hide-mobile">
                      {tags.length
                        ? tags.map((t, i) => (
                            <span key={t.slug}>
                              {i > 0 && ", "}
                              <Link href={qs({ tag: t.slug, paged: undefined })}>{t.name}</Link>
                            </span>
                          ))
                        : "—"}
                    </td>
                  )}
                  <td>
                    <SeoBadge score={r.seoScore} threshold={seo.publishThreshold} keyword={r.focusKeyword} />
                  </td>
                  <td className="hide-mobile">
                    {r.status === "published" ? "Published" : "Last Modified"}
                    <br />
                    {fmtDate(r.status === "published" ? r.publishedAt : r.updatedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
      <form id="filter-get" action={base} hidden>
        {status !== "all" && <input type="hidden" name="post_status" value={status} />}
        {params.s && <input type="hidden" name="s" value={params.s} />}
      </form>
      {/* One tiny form per row so the row actions submit a single id */}
      {rows.map((r) => (
        <form key={r.id} id={`row-${r.id}`} action={bulkPosts} hidden>
          <input type="hidden" name="ids" value={r.id} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="back" value={back} />
        </form>
      ))}
      <div className="wp-tablenav">
        <span />
        <Pagination page={page} pages={pages} total={total} href={(p) => qs({ paged: String(p) })} />
      </div>
    </div>
  );
}

function FilterForm({ params, categories, threshold }: { params: ListParams; categories: { id: number; name: string; depth: number }[]; threshold: number; base: string }) {
  return (
    <>
      <select name="cat" form="filter-get" defaultValue={params.cat ?? ""} aria-label="Filter by category">
        <option value="">All Categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {"   ".repeat(c.depth)}
            {c.name}
          </option>
        ))}
      </select>
      <select name="seo" form="filter-get" defaultValue={params.seo ?? ""} aria-label="Filter by SEO score">
        <option value="">All SEO Scores</option>
        <option value="good">Good ({threshold}+)</option>
        <option value="poor">Needs work (under {threshold})</option>
        <option value="nokw">No focus keyword</option>
      </select>
      <button className="wp-btn" form="filter-get">Filter</button>
    </>
  );
}
