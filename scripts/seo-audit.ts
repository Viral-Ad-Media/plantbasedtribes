/**
 * Scores every post in content/posts with the same analyser the dashboard uses.
 * Usage: npm run seo:audit [-- --verbose] [-- slug]
 * Exits with code 1 if any post is below the publish threshold (handy in CI).
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { analyzeSeo, DEFAULT_SEO_SETTINGS } from "../src/lib/seo/analyze";

const dir = path.join(__dirname, "../content/posts");
const seed = JSON.parse(readFileSync(path.join(__dirname, "../src/db/seed-data.json"), "utf8")) as { posts: { slug: string; image: string | null }[] };
const verbose = process.argv.includes("--verbose");
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));

function frontmatter(src: string) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta: Record<string, string> = {};
  for (const line of (m?.[1] ?? "").split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
  }
  return { meta, body: (m?.[2] ?? src).trim() };
}

const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
const posts = files.map((f) => ({ slug: f.replace(/\.md$/, ""), ...frontmatter(readFileSync(path.join(dir, f), "utf8")) }));
let failing = 0;
const rows = posts
  .filter((p) => !only.length || only.includes(p.slug))
  .map((p) => {
    const r = analyzeSeo({
      title: p.meta.title,
      slug: p.slug,
      content: p.body,
      excerpt: p.meta.excerpt,
      focusKeyword: p.meta.focusKeyword,
      secondaryKeywords: p.meta.secondaryKeywords,
      seoTitle: p.meta.seoTitle,
      metaDescription: p.meta.metaDescription,
      image: seed.posts.find((s) => s.slug === p.slug)?.image ?? null,
      imageAlt: p.meta.imageAlt || p.meta.title,
      siteName: "Plant Based Tribes",
      siteUrl: "https://plantbasedtribes.com",
      otherFocusKeywords: posts.filter((o) => o.slug !== p.slug).map((o) => o.meta.focusKeyword).filter(Boolean),
    });
    if (r.score < DEFAULT_SEO_SETTINGS.publishThreshold) failing++;
    return { slug: p.slug, r };
  })
  .sort((a, b) => a.r.score - b.r.score);

for (const { slug, r } of rows) {
  console.log(`${String(r.score).padStart(3)}  ${slug}  (${r.stats.words} words, density ${r.stats.density}%)`);
  if (verbose) for (const c of r.checks.filter((c) => c.status !== "pass")) console.log(`       - [${c.earned}/${c.weight}] ${c.message}`);
}
const avg = Math.round(rows.reduce((s, x) => s + x.r.score, 0) / rows.length);
console.log(`\n${rows.length} posts · average ${avg} · ${failing} below ${DEFAULT_SEO_SETTINGS.publishThreshold}`);
process.exit(failing ? 1 : 0);
