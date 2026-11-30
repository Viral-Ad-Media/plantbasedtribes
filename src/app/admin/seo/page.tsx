import Link from "next/link";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getGeneralSettings, getSeoSettings } from "@/lib/settings";
import { analyzeSeo, scoreTone } from "@/lib/seo/analyze";
import { SITE } from "@/lib/site";
import { rescoreAll } from "./actions";
import { Heading, Notice, SeoBadge } from "../_components/ui";

export const metadata = { title: "SEO Content Audit" };

export default async function SeoAudit({ searchParams }: { searchParams: Promise<{ message?: string; show?: string }> }) {
  const { message, show } = await searchParams;
  const [settings, general] = await Promise.all([getSeoSettings(), getGeneralSettings()]);
  const posts = await db
    .select()
    .from(schema.post)
    .where(and(eq(schema.post.type, "post"), ne(schema.post.status, "trash")))
    .orderBy(sql`${schema.post.seoScore} asc nulls first`, asc(schema.post.title));
  const kws = posts.map((p) => ({ id: p.id, k: p.focusKeyword })).filter((x) => x.k);
  const audited = posts.map((p) => ({
    p,
    r: analyzeSeo({ ...p, siteName: general.siteTitle, siteUrl: SITE.url, otherFocusKeywords: kws.filter((x) => x.id !== p.id).map((x) => x.k!) }, settings),
  }));
  const list = show === "failing" ? audited.filter((a) => a.r.score < settings.publishThreshold) : audited;
  const passing = audited.filter((a) => a.r.score >= settings.publishThreshold).length;
  const avg = audited.length ? Math.round(audited.reduce((s, a) => s + a.r.score, 0) / audited.length) : 0;
  const issueCounts = new Map<string, number>();
  for (const a of audited) for (const c of a.r.checks) if (c.status !== "pass") issueCounts.set(c.id, (issueCounts.get(c.id) ?? 0) + 1);
  const LABELS: Record<string, string> = {
    "kw-in-title": "Focus keyword missing from SEO title", "kw-in-description": "Focus keyword missing from meta description", "kw-in-url": "Focus keyword not in URL",
    "kw-in-intro": "Focus keyword not in first paragraph", "kw-in-content": "Focus keyword not in content", "content-length": `Under ${settings.minWords} words`,
    "title-length": "SEO title length", "description-length": "Meta description length", "kw-in-subheading": "Focus keyword not in a subheading",
    "kw-in-alt": "Focus keyword not in image alt", "kw-density": "Keyword density out of range", "url-length": "URL too long", "external-link": "No external link",
    "internal-link": "Fewer than 2 internal links", "kw-unique": "Focus keyword used by another post", "secondary-keywords": "Secondary keyword missing",
    "no-h1": "Extra H1 in content", "kw-title-start": "Keyword not at start of title", "title-power-word": "No power word in title", "title-number": "No number in title",
    "short-paragraphs": "Paragraph over 120 words", "has-media": "No image", "has-faq": "No FAQ section", "kw-in-conclusion": "Keyword not in closing section",
  };

  return (
    <div>
      <Heading title="SEO Content Audit">
        <form action={rescoreAll}><button className="wp-btn wp-page-title-action">Recalculate all scores</button></form>
      </Heading>
      {message && <Notice>{message}</Notice>}
      <div className="wp-dash !mt-0">
        <div className="wp-postbox">
          <h2>Site SEO score</h2>
          <div className="inside flex items-center gap-4">
            <div className={`seo-ring ${scoreTone(avg, settings.publishThreshold)}`} style={{ ["--p" as string]: avg }}><span>{avg}</span></div>
            <div className="leading-6">
              <div><strong>{passing}</strong> of {audited.length} posts score {settings.publishThreshold}+</div>
              <div>Publishing threshold: <strong>{settings.publishThreshold}</strong> (<Link href="/admin/seo/settings">change</Link>)</div>
            </div>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Most common issues</h2>
          <div className="inside">
            {[...issueCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => (
              <div key={id} className="flex justify-between border-b border-[#f0f0f1] py-1"><span>{LABELS[id] ?? id}</span><strong>{n}</strong></div>
            ))}
            {!issueCounts.size && <p>No issues found. 🎉</p>}
          </div>
        </div>
      </div>
      <ul className="wp-subsubsub">
        <li><Link href="?" className={show !== "failing" ? "current" : ""}>All <span className="count">({audited.length})</span></Link></li>
        <li><Link href="?show=failing" className={show === "failing" ? "current" : ""}>Below {settings.publishThreshold} <span className="count">({audited.length - passing})</span></Link></li>
      </ul>
      <table className="wp-table mt-2">
        <thead><tr><th>Post</th><th>Score</th><th className="hide-mobile">Focus keyword</th><th className="hide-mobile">Words</th><th className="hide-mobile">What to fix</th></tr></thead>
        <tbody>
          {list.map(({ p, r }) => (
            <tr key={p.id}>
              <td className="column-primary">
                <Link className="row-title" href={`/admin/posts/${p.id}`}>{p.title}</Link>
                <div className="text-[12px] text-[#646970]">{p.status === "published" ? "Published" : p.status}</div>
              </td>
              <td><SeoBadge score={r.score} threshold={settings.publishThreshold} /></td>
              <td className="hide-mobile">{p.focusKeyword || <em>none</em>}</td>
              <td className="hide-mobile">{r.stats.words}</td>
              <td className="hide-mobile text-[12px]">
                {r.checks.filter((c) => c.status !== "pass").sort((a, b) => b.weight - b.earned - (a.weight - a.earned)).slice(0, 3).map((c) => (
                  <div key={c.id}>• {c.message}</div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
