import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PostCard, PostGrid, cardMeta } from "@/components/post-card";
import { SHELVES, getBlogPosts, type BlogPost } from "@/lib/blog";

export const metadata: Metadata = {
  title: "The Journal: recipes and guides",
  description: "Every plant-based recipe and beginner guide from Plant Based Tribes, newest first. Browse by soups, salads, mains, drinks, desserts and guides.",
  alternates: { canonical: "/blog" },
};

const PER_PAGE = 12;

type Props = { searchParams: Promise<{ shelf?: string; page?: string }> };

function href(shelf: string | undefined, page = 1) {
  const q = new URLSearchParams();
  if (shelf) q.set("shelf", shelf);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return s ? `/blog?${s}` : "/blog";
}

const quick = (p: BlogPost) => p.kind === "recipe" && p.paths.includes("method/30-minutes-or-less");

export default async function Blog({ searchParams }: Props) {
  const sp = await searchParams;
  const all = await getBlogPosts();
  const shelf = SHELVES.find((s) => s.path === sp.shelf);
  const filtered = shelf ? all.filter((p) => p.categoryPath === shelf.path || p.paths.some((x) => x.startsWith(`${shelf.path}/`))) : all;
  const counts = new Map(SHELVES.map((s) => [s.path, all.filter((p) => p.categoryPath === s.path).length]));

  const page = Math.max(1, Number(sp.page) || 1);
  const isFront = !shelf && page === 1;

  // The front page leads with a featured story and three runners-up.
  // The front page leads with the newest recipe (photos sell food) and the next three posts.
  const lead = all.find((p) => p.kind === "recipe" && p.image) ?? all[0];
  const top = lead ? [lead, ...all.filter((p) => p.id !== lead.id).slice(0, 3)] : [];
  const [featured, ...runnersUp] = isFront ? top : [];
  // Keep those four out of the stream on every unfiltered page so pagination stays stable.
  const shown = new Set(!shelf ? top.map((p) => p.id) : []);
  const guides = isFront ? all.filter((p) => p.kind === "article").slice(0, 3) : [];

  const stream = filtered.filter((p) => !shown.has(p.id));
  const pages = Math.max(1, Math.ceil(stream.length / PER_PAGE));
  const current = Math.min(page, pages);
  const list = stream.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  // Quick wins come from further back so they don't repeat the first page of the stream.
  const quickWins = isFront ? stream.slice(PER_PAGE).filter(quick).slice(0, 4) : [];

  return (
    <div className="pb-8">
      {/* Masthead */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-7xl px-6 pt-12 pb-10 md:pt-16 md:pb-12 lg:px-10">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <p className="eyebrow enter">The Plant Based Tribes journal</p>
              <h1 className="display enter enter-1 mt-4 text-[2.75rem] text-ink sm:text-6xl lg:text-[4.5rem]">
                {shelf ? (
                  <>
                    {shelf.label}. <span className="text-muted">Fresh from the tribe kitchen.</span>
                  </>
                ) : (
                  <>
                    Cook more plants. <span className="text-muted">Start with tonight.</span>
                  </>
                )}
              </h1>
            </div>
            <form action="/search" className="enter enter-2 relative w-full md:max-w-xs">
              <label htmlFor="blog-search" className="sr-only">Search recipes and guides</label>
              <input id="blog-search" name="q" type="search" placeholder="Search 60+ recipes" className="field pr-12" />
              <button type="submit" aria-label="Search" className="absolute top-0 right-0 grid size-12 place-items-center text-muted hover:text-ink">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </button>
            </form>
          </div>

          {/* Shelf filter */}
          <nav aria-label="Browse by shelf" className="-mx-6 mt-10 overflow-x-auto px-6 lg:mx-0 lg:px-0">
            <ul className="flex w-max gap-2">
              <li>
                <Link href="/blog" className="shelf" aria-current={!shelf ? "page" : undefined}>
                  Everything <span className="shelf-count">{all.length}</span>
                </Link>
              </li>
              {SHELVES.map((s) => (
                <li key={s.path}>
                  <Link href={href(s.path)} className="shelf" aria-current={shelf?.path === s.path ? "page" : undefined}>
                    {s.label} <span className="shelf-count">{counts.get(s.path)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      {/* Featured story */}
      {featured && (
        <section className="mx-auto grid max-w-7xl gap-10 px-6 pt-10 md:pt-14 lg:grid-cols-12 lg:gap-12 lg:px-10">
          <Link href={`/${featured.slug}`} className="group lg:col-span-8">
            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-surface">
              {featured.image && (
                <Image
                  src={featured.image}
                  alt={featured.imageAlt ?? featured.title}
                  fill
                  priority
                  sizes="(min-width: 1024px) 66vw, 100vw"
                  className="card-photo object-cover"
                />
              )}
            </div>
            <div className="mt-6 max-w-2xl">
              <p className="eyebrow">Latest {featured.kind === "article" ? "guide" : "recipe"}{featured.category ? ` · ${featured.category}` : ""}</p>
              <h2 className="display mt-3 text-3xl text-ink md:text-5xl">
                <span className="link-draw-thick">{featured.title}</span>
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-muted">{featured.excerpt}</p>
              <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] font-medium">
                <span className="link-arrow">{featured.kind === "article" ? "Read the guide" : "Get the recipe"}</span>
                {cardMeta(featured) && <span className="text-muted">{cardMeta(featured)}</span>}
              </p>
            </div>
          </Link>

          <aside className="lg:col-span-4">
            <h2 className="eyebrow border-b border-line pb-3">Also fresh</h2>
            <ol className="divide-y divide-line">
              {runnersUp.map((p, i) => (
                <li key={p.id}>
                  <Link href={`/${p.slug}`} className="group flex gap-4 py-5">
                    <span className="font-display text-2xl font-semibold text-leaf-700/40 tabular-nums">{String(i + 2).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-leaf-700">{p.category}</p>
                      <h3 className="mt-1 font-display text-lg leading-snug font-semibold tracking-[-0.015em] text-ink group-hover:text-leaf-900">
                        {p.title}
                      </h3>
                      {cardMeta(p) && <p className="mt-1.5 text-[13px] text-muted">{cardMeta(p)}</p>}
                    </div>
                    <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-surface">
                      {p.image && <Image src={p.image} alt="" fill sizes="80px" className="card-photo object-cover" />}
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
            <Link href="/plant-based-recipe" className="link-arrow mt-2">All recipes by category</Link>
          </aside>
        </section>
      )}

      {/* Start here: guides band */}
      {guides.length > 0 && (
        <section className="mx-auto mt-16 max-w-7xl px-0 md:mt-24 md:px-6 lg:px-10">
          <div className="overflow-hidden bg-leaf-900 px-6 py-12 text-white md:rounded-[2rem] md:px-12 md:py-14">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow text-sun-400">New to plant-based?</p>
                <h2 className="display mt-3 text-3xl md:text-5xl">Start here.</h2>
              </div>
              <p className="max-w-md text-white/75">
                Three short guides that answer the big questions: what to eat, where protein comes from, and how to plan a week.
              </p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {guides.map((g, i) => (
                <Link key={g.id} href={`/${g.slug}`} className="guide-card group">
                  <span className="font-display text-sm font-semibold text-sun-400">Guide {i + 1}</span>
                  <h3 className="mt-2 font-display text-xl leading-snug font-semibold tracking-[-0.015em]">{g.title}</h3>
                  <p className="mt-2 line-clamp-2 text-[15px] text-white/70">{g.excerpt}</p>
                  <p className="mt-auto pt-5 text-[13px] font-medium text-white/80">
                    {g.readMinutes} min read <span className="ml-1 inline-block transition-transform group-hover:translate-x-1">→</span>
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Quick wins */}
      {quickWins.length > 0 && (
        <section className="mx-auto mt-16 max-w-7xl px-6 md:mt-24 lg:px-10">
          <div className="flex items-end justify-between gap-6">
            <h2 className="display text-3xl text-ink md:text-[2.75rem]">
              Dinner in 30. <span className="text-muted">No fuss, all flavour.</span>
            </h2>
            <Link href="/category/method/30-minutes-or-less" className="link-arrow hidden shrink-0 sm:inline-flex">See all</Link>
          </div>
          <div className="-mx-6 mt-8 overflow-x-auto px-6 pb-2 lg:mx-0 lg:px-0">
            <div className="grid w-max grid-flow-col auto-cols-[78vw] gap-4 sm:auto-cols-[20rem] lg:w-auto lg:grid-flow-row lg:grid-cols-4 lg:auto-cols-auto">
              {quickWins.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* The stream */}
      <section id="latest" className="mx-auto mt-16 max-w-7xl scroll-mt-28 px-6 md:mt-24 lg:px-10">
        <div className="flex items-end justify-between gap-6 border-b border-line pb-5">
          <h2 className="display text-3xl text-ink md:text-[2.75rem]">
            {shelf ? `All ${shelf.label.toLowerCase()}` : current > 1 ? "More from the journal" : "Latest from the kitchen"}
          </h2>
          <p className="shrink-0 text-[15px] text-muted">
            {stream.length} {stream.length === 1 ? "post" : "posts"}
            {pages > 1 && ` · page ${current} of ${pages}`}
          </p>
        </div>
        <div className="mt-8 md:mt-10">
          <PostGrid posts={list} priorityCount={isFront ? 0 : 3} />
        </div>

        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
            {current > 1 && (
              <Link href={`${href(shelf?.path, current - 1)}#latest`} className="pager" rel="prev">
                ← Newer
              </Link>
            )}
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={`${href(shelf?.path, n)}#latest`}
                className="pager pager-num"
                aria-current={n === current ? "page" : undefined}
              >
                {n}
              </Link>
            ))}
            {current < pages && (
              <Link href={`${href(shelf?.path, current + 1)}#latest`} className="pager" rel="next">
                Older →
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
