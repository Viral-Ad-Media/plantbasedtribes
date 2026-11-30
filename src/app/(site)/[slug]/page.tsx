import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AffiliateProduct } from "@/components/affiliate-product";
import { PostGrid, formatMinutes } from "@/components/post-card";
import { ReadingProgress, TocInline, TocSidebar } from "@/components/table-of-contents";
import { requireStaff } from "@/lib/auth";
import { SHELVES, readMinutes, wordCount } from "@/lib/blog";
import { SITE, getPostBySlug, getPostCategories, getRelatedPosts } from "@/lib/content";
import { renderPostBody } from "@/lib/render";
import { buildPostJsonLd, buildPostMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };

async function load({ params, searchParams }: Props) {
  const [{ slug }, { preview }] = await Promise.all([params, searchParams]);
  const isPreview = preview === "1" && !!(await requireStaff());
  return { post: await getPostBySlug(slug, isPreview), isPreview };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { post } = await load(props);
  return post ? buildPostMetadata(post) : {};
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function PostPage(props: Props) {
  const { post: p, isPreview } = await load(props);
  if (!p) notFound();
  const [cats, related, body] = await Promise.all([getPostCategories(p.id), getRelatedPosts(p.id), renderPostBody(p.content)]);
  const isRecipe = p.kind === "recipe";
  const jsonLd = buildPostJsonLd(p, cats);

  const shelf = SHELVES.find((s) => cats.some((c) => c.path === s.path || c.path.startsWith(`${s.path}/`)));
  const minutesToRead = readMinutes(wordCount(p.content));
  const total = (p.prepMinutes ?? 0) + (p.cookMinutes ?? 0);
  const facts = [
    ["Prep", p.prepMinutes ? formatMinutes(p.prepMinutes) : null],
    ["Cook", p.cookMinutes ? formatMinutes(p.cookMinutes) : null],
    ["Total", total && p.prepMinutes && p.cookMinutes ? formatMinutes(total) : null],
    ["Serves", p.servings],
  ].filter(([, v]) => v) as [string, string][];

  const showToc = p.showToc && body.toc.filter((t) => t.level === 2).length >= 2;
  const recipeStart = body.toc.find((t) => /ingredient/i.test(t.text));
  const updated = p.updatedAt.getTime() - p.publishedAt.getTime() > 86_400_000;
  const url = `${SITE.url}/${p.slug}`;
  const pinUrl = `https://www.pinterest.com/pin/create/button/?${new URLSearchParams({
    url,
    description: p.title,
    ...(p.image ? { media: `${SITE.url}${p.image}` } : {}),
  })}`;

  return (
    <article>
      <ReadingProgress />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {isPreview && p.status !== "published" && (
        <p className="bg-sun-400 px-6 py-2 text-center text-sm font-semibold text-ink">Preview: this post is a {p.status} and not public yet.</p>
      )}

      {/* Header */}
      <header className="mx-auto max-w-7xl px-6 pt-10 md:pt-16 lg:px-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-muted">
          <Link href="/blog" className="link-draw">Journal</Link>
          {shelf && (
            <>
              <span aria-hidden="true">/</span>
              <Link href={`/blog?shelf=${shelf.path}`} className="link-draw text-leaf-700">{shelf.label}</Link>
            </>
          )}
        </nav>
        <div className="mt-5 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="display text-[2.6rem] text-ink sm:text-6xl lg:text-[4.25rem]">{p.title}</h1>
            <p className="mt-5 max-w-[40rem] text-lg leading-relaxed text-muted md:text-xl">{p.excerpt}</p>
          </div>
          <div className="flex flex-col gap-4 lg:col-span-4 lg:items-end">
            <p className="flex items-center gap-3 text-[14px] text-muted lg:flex-row-reverse lg:text-right">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-leaf-100">
                <Image src="/brand/leaves.png" alt="" width={26} height={11} />
              </span>
              <span>
                <Link href="/about-author" className="font-semibold text-ink link-draw">Plant Based Tribes kitchen</Link>
                <br />
                <time dateTime={p.publishedAt.toISOString()}>{dateFmt.format(p.publishedAt)}</time>
                {updated && <> · updated {dateFmt.format(p.updatedAt)}</>}
                {" · "}
                {minutesToRead} min read
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {isRecipe && recipeStart && (
                <a href={`#${recipeStart.id}`} className="btn min-h-11 px-5 text-[15px]">
                  Jump to recipe
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M12 5v14M6 13l6 6 6-6" />
                  </svg>
                </a>
              )}
              <a href={pinUrl} target="_blank" rel="noopener" className="btn-ghost">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.8 0 1.3.6 1.3 1.4 0 .9-.6 2.2-.9 3.4-.2 1 .5 1.9 1.6 1.9 1.9 0 3.3-2 3.3-4.8 0-2.5-1.8-4.3-4.4-4.3-3 0-4.8 2.3-4.8 4.6 0 .9.4 1.9.8 2.4l.1.4-.3 1.1c0 .2-.2.2-.4.1-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2 1-.9 2.2-1.4 2.9A10 10 0 1 0 12 2Z" />
                </svg>
                Save
              </a>
            </div>
          </div>
        </div>
      </header>

      {p.image && (
        <div className="mx-auto mt-10 max-w-7xl md:mt-12 md:px-6 lg:px-10">
          <div className="relative aspect-[16/10] overflow-hidden bg-surface md:aspect-[21/10] md:rounded-[2rem]">
            <Image src={p.image} alt={p.imageAlt ?? p.title} fill priority sizes="(min-width: 1280px) 1280px, 100vw" className="object-cover" />
          </div>
        </div>
      )}

      {/* Body + sidebar */}
      <div className="mx-auto mt-10 grid max-w-7xl gap-12 px-6 md:mt-14 lg:grid-cols-[minmax(0,1fr)_16rem] lg:px-10 xl:gap-16">
        <div className="mx-auto w-full max-w-[42rem]">
          {facts.length > 0 && (
            <dl className="facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {showToc && (
            <div className="mb-10 lg:hidden">
              <TocInline items={body.toc} />
            </div>
          )}
          <div id="article-body" className={`prose prose-lg prose-recipe prose-a:font-semibold max-w-none ${isRecipe ? "is-recipe" : "is-article"}`}>
            {body.segments.map((s, i) =>
              s.type === "html" ? (
                <div key={i} className="contents" dangerouslySetInnerHTML={{ __html: s.html }} />
              ) : (
                <AffiliateProduct key={i} product={s.product} />
              ),
            )}
          </div>

          {/* Footer of the article */}
          <footer className="mt-14 space-y-8 border-t border-line pt-8">
            {cats.length > 0 && (
              <nav aria-label="Filed under">
                <p className="eyebrow">Filed under</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {cats.map((c) => (
                    <Link key={c.id} href={`/category/${c.path}`} className="chip">
                      {c.name}
                    </Link>
                  ))}
                </div>
              </nav>
            )}
            <div className="grid gap-5 rounded-3xl bg-leaf-50 p-6 sm:grid-cols-[auto_1fr] sm:items-center md:p-8">
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white">
                <Image src="/brand/leaves.png" alt="" width={36} height={15} />
              </span>
              <div className="flex-1">
                <p className="font-display text-xl font-semibold text-ink">Cooked this? Tell the tribe.</p>
                <p className="mt-1 text-muted">Save it to Pinterest for later, or find your next favourite in the journal.</p>
              </div>
              <div className="flex flex-wrap gap-2 sm:col-start-2">
                <a href={pinUrl} target="_blank" rel="noopener" className="btn-ghost bg-white">Save to Pinterest</a>
                <Link href="/blog" className="btn min-h-11 px-5 text-[15px]">More recipes</Link>
              </div>
            </div>
          </footer>
        </div>

        {showToc ? (
          <aside className="hidden lg:block">
            <div className="sticky top-28">
              <TocSidebar items={body.toc} />
            </div>
          </aside>
        ) : (
          <div className="hidden lg:block" aria-hidden="true" />
        )}
      </div>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pt-24 md:pt-32 lg:px-10">
          <h2 className="display text-3xl text-ink md:text-[2.75rem]">
            Keep cooking. <span className="text-muted">More from the same shelf.</span>
          </h2>
          <div className="mt-8 md:mt-12">
            <PostGrid posts={related} priorityCount={0} />
          </div>
        </section>
      )}
    </article>
  );
}
