/**
 * On-page SEO analyser.
 *
 * Scores a post from 0 to 100 against a checklist modelled on how Rank Math
 * grades content, with the extra rules used by the n8n "Blog Content Network"
 * and "Rank Math Master" workflows (two focus keywords, keyword in the
 * conclusion, no H1 in the body, paragraphs of 120 words or fewer, a
 * keyword-density band, internal + do-follow external links, and so on).
 *
 * This module has no server-only dependencies, so the editor runs it live in
 * the browser and the server runs the same code to enforce the publish gate.
 */
import { marked } from "marked";

export type SeoSettings = {
  /** Minimum score needed to publish. */
  publishThreshold: number;
  /** Word count that earns full marks for content length. */
  minWords: number;
  /** Primary keyword density band (percent) that earns full marks. */
  densityMin: number;
  densityMax: number;
  titleMin: number;
  titleMax: number;
  descriptionMin: number;
  descriptionMax: number;
  /** Used when the SEO title is left blank. */
  titleTemplate: string;
};

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  publishThreshold: 80,
  minWords: 600,
  densityMin: 1,
  densityMax: 2.5,
  titleMin: 30,
  titleMax: 60,
  descriptionMin: 120,
  descriptionMax: 160,
  titleTemplate: "%title% | %sitename%",
};

export type SeoInput = {
  title: string;
  slug: string;
  /** Markdown body */
  content: string;
  excerpt?: string | null;
  focusKeyword?: string | null;
  /** Comma separated */
  secondaryKeywords?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  image?: string | null;
  imageAlt?: string | null;
  siteName: string;
  siteUrl: string;
  /** Focus keywords already used by other posts (any case). */
  otherFocusKeywords?: string[];
};

export type CheckGroup = "basic" | "additional" | "title" | "readability";
export type CheckStatus = "pass" | "warn" | "fail";

export type SeoCheck = {
  id: string;
  group: CheckGroup;
  status: CheckStatus;
  message: string;
  weight: number;
  earned: number;
};

export type SeoResult = {
  score: number;
  checks: SeoCheck[];
  effectiveTitle: string;
  effectiveDescription: string;
  stats: {
    words: number;
    keywordCount: number;
    density: number;
    secondary: { keyword: string; count: number }[];
    internalLinks: number;
    externalLinks: number;
    images: number;
    headings: number;
    longestParagraph: number;
  };
};

export const GROUP_LABELS: Record<CheckGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  readability: "Content Readability",
};

/** Words that make a title more compelling (sentiment + "power" words). */
const POWER_WORDS = [
  "amazing", "authentic", "best", "bold", "brilliant", "classic", "cozy", "cosy", "creamy", "crispy", "crunchy",
  "delicious", "easy", "effortless", "essential", "epic", "fast", "favorite", "favourite", "fresh", "foolproof",
  "fluffy", "guide", "healthy", "hearty", "homemade", "irresistible", "joyful", "light", "luscious", "must-try",
  "nourishing", "perfect", "proven", "quick", "rich", "satisfying", "secret", "simple", "simply", "smart", "smoky",
  "speedy", "spicy", "stunning", "super", "tasty", "ultimate", "vibrant", "warming", "wholesome", "zesty",
  "comforting", "complete", "beginner", "beginners", "budget", "cheap", "flavorful", "flavourful", "refreshing",
  "silky", "sweet", "tangy", "golden", "loaded", "honest", "free", "instant", "top", "gorgeous",
];

/* ------------------------------ helpers ------------------------------ */

export function splitKeywords(v?: string | null) {
  const seen = new Set<string>();
  return String(v ?? "")
    .split(/[,;|\n]+/)
    .map((k) => k.replace(/\s+/g, " ").trim())
    .filter((k) => {
      const key = k.toLowerCase();
      if (!k || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function slugify(v: string) {
  return v
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function decode(s: string) {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

export function htmlToText(html: string) {
  return decode(html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " "))
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function norm(s: string) {
  return s.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
}

export function countWords(text: string) {
  return text.match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/gi)?.length ?? 0;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whole-phrase, case-insensitive occurrences (same rule as the n8n density check). */
export function countPhrase(text: string, phrase: string) {
  const words = norm(phrase).split(" ").filter(Boolean);
  if (!words.length) return 0;
  const re = new RegExp(`(^|[^a-z0-9])${words.map(escapeRe).join("\\s+")}(?=$|[^a-z0-9])`, "gi");
  return norm(text).match(re)?.length ?? 0;
}

function has(text: string, phrase: string) {
  return countPhrase(text, phrase) > 0;
}

export function resolveTitle(template: string, vars: { title: string; siteName: string }) {
  return template
    .replace(/%title%/g, vars.title)
    .replace(/%sitename%/g, vars.siteName)
    .replace(/%sep%/g, "|")
    .replace(/\s+/g, " ")
    .trim();
}

export function markdownToHtml(md: string) {
  return marked.parse(md ?? "", { async: false }) as string;
}

/* ------------------------------ analysis ------------------------------ */

export function analyzeSeo(input: SeoInput, settings: SeoSettings = DEFAULT_SEO_SETTINGS): SeoResult {
  const html = markdownToHtml(input.content);
  const text = htmlToText(html);
  const words = countWords(text);
  const kw = (input.focusKeyword ?? "").replace(/\s+/g, " ").trim();
  const secondaries = splitKeywords(input.secondaryKeywords).filter((k) => norm(k) !== norm(kw));
  const effectiveTitle = (input.seoTitle ?? "").trim() || resolveTitle(settings.titleTemplate, { title: input.title, siteName: input.siteName });
  const effectiveDescription = ((input.metaDescription ?? "").trim() || (input.excerpt ?? "").trim()).replace(/\s+/g, " ");

  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: htmlToText(m[2]) }));
  const subheadings = headings.filter((h) => h.level === 2 || h.level === 3);
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => htmlToText(m[1]));
  const longestParagraph = paragraphs.reduce((max, p) => Math.max(max, countWords(p)), 0);
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => decode(m[0].match(/\balt=["']([^"']*)["']/i)?.[1] ?? ""));
  const alts = [...imgs, ...(input.image ? [input.imageAlt ?? ""] : [])];

  let host = "";
  try {
    host = new URL(input.siteUrl).host.replace(/^www\./, "");
  } catch {}
  const links = [...html.matchAll(/<a\b([^>]*)>/gi)].map((m) => ({
    href: decode(m[1].match(/\bhref=["']([^"']*)["']/i)?.[1] ?? ""),
    rel: (m[1].match(/\brel=["']([^"']*)["']/i)?.[1] ?? "").toLowerCase(),
  }));
  const isInternal = (href: string) => href.startsWith("/") || href.startsWith("#") || (!!host && href.replace(/^https?:\/\/(www\.)?/, "").startsWith(host));
  const internal = links.filter((l) => isInternal(l.href) && !l.href.startsWith("#"));
  const external = links.filter((l) => /^https?:\/\//i.test(l.href) && !isInternal(l.href));
  const externalFollow = external.filter((l) => !/nofollow|sponsored|ugc/.test(l.rel));

  // Opening = first paragraph, or the first 10% of the text (min 200 chars), whichever is longer.
  const opening = [paragraphs[0] ?? "", text.slice(0, Math.max(200, Math.ceil(text.length * 0.1)))].join(" ");
  // Closing = the "Conclusion"-style section if there is one, otherwise everything after the last H2.
  const h2s = [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => ({ index: m.index, text: htmlToText(m[1]) }));
  const conclusionH2 = h2s.find((h) => /conclusion|final thoughts|wrapping up|in summary|the bottom line|to sum up/i.test(h.text)) ?? h2s.at(-1);
  const conclusion = conclusionH2 ? htmlToText(html.slice(conclusionH2.index)) : (paragraphs.at(-1) ?? "");
  const hasFaq = headings.some((h) => /faq|frequently asked|questions/i.test(h.text));

  const kwCount = kw ? countPhrase(text, kw) : 0;
  const density = words ? Math.round((kwCount / words) * 10000) / 100 : 0;
  const secondaryStats = secondaries.map((k) => ({ keyword: k, count: countPhrase(text, k) }));

  const checks: SeoCheck[] = [];
  const add = (id: string, group: CheckGroup, weight: number, ratio: number, message: string) => {
    const r = Math.max(0, Math.min(1, ratio));
    checks.push({ id, group, weight, earned: Math.round(weight * r * 10) / 10, status: r >= 1 ? "pass" : r > 0 ? "warn" : "fail", message });
  };
  const noKw = "Set a focus keyword for this post.";

  /* Basic SEO: 50 */
  add("kw-in-title", "basic", 10, kw && has(effectiveTitle, kw) ? 1 : 0,
    !kw ? noKw : has(effectiveTitle, kw) ? "Focus keyword is in the SEO title." : "Add the focus keyword to the SEO title.");
  add("kw-in-description", "basic", 6, kw && has(effectiveDescription, kw) ? 1 : 0,
    !kw ? noKw : has(effectiveDescription, kw) ? "Focus keyword is in the meta description." : "Add the focus keyword to the meta description.");
  const kwSlug = slugify(kw);
  const inUrl = !!kw && (`-${input.slug}-`).includes(`-${kwSlug}-`);
  add("kw-in-url", "basic", 6, inUrl ? 1 : 0,
    !kw ? noKw : inUrl ? "Focus keyword is in the URL." : `Use the focus keyword in the URL slug (e.g. “${kwSlug}”).`);
  add("kw-in-intro", "basic", 6, kw && has(opening, kw) ? 1 : 0,
    !kw ? noKw : has(opening, kw) ? "Focus keyword appears in the first paragraph." : "Use the focus keyword in the first paragraph.");
  add("kw-in-content", "basic", 4, kwCount > 0 ? 1 : 0,
    !kw ? noKw : kwCount ? `Focus keyword appears ${kwCount} time${kwCount === 1 ? "" : "s"} in the content.` : "Use the focus keyword in the content.");
  add("content-length", "basic", 10, words / settings.minWords,
    words >= settings.minWords ? `Content is ${words} words long. Good job!` : `Content is ${words} words long. Aim for at least ${settings.minWords}.`);
  const tl = effectiveTitle.length;
  add("title-length", "basic", 4, tl >= settings.titleMin && tl <= settings.titleMax ? 1 : tl > 0 ? 0.5 : 0,
    tl > settings.titleMax ? `SEO title is ${tl} characters. Keep it to ${settings.titleMax} or fewer so it isn't cut off.`
      : tl < settings.titleMin ? `SEO title is ${tl} characters. Use at least ${settings.titleMin}.`
      : `SEO title is ${tl} characters.`);
  const dl = effectiveDescription.length;
  add("description-length", "basic", 4, dl >= settings.descriptionMin && dl <= settings.descriptionMax ? 1 : dl > 0 ? 0.5 : 0,
    !dl ? "Write a meta description."
      : dl > settings.descriptionMax ? `Meta description is ${dl} characters. Keep it to ${settings.descriptionMax} or fewer.`
      : dl < settings.descriptionMin ? `Meta description is ${dl} characters. Use ${settings.descriptionMin}-${settings.descriptionMax}.`
      : `Meta description is ${dl} characters.`);

  /* Additional: 30 */
  const kwHeading = !!kw && subheadings.some((h) => has(h.text, kw));
  add("kw-in-subheading", "additional", 5, kwHeading ? 1 : 0,
    !kw ? noKw : kwHeading ? "Focus keyword is in a subheading (H2/H3)." : "Use the focus keyword in at least one H2 or H3 subheading.");
  const kwAlt = !!kw && alts.some((a) => has(a, kw));
  add("kw-in-alt", "additional", 4, kwAlt ? 1 : 0,
    !kw ? noKw : kwAlt ? "Focus keyword is in an image's alt text." : alts.length ? "Add the focus keyword to the featured image's alt text." : "Add an image with the focus keyword in its alt text.");
  const densityOk = density >= settings.densityMin && density <= settings.densityMax;
  add("kw-density", "additional", 5, !kw ? 0 : densityOk ? 1 : density > settings.densityMax ? 0 : density > 0 ? 0.5 : 0,
    !kw ? noKw
      : densityOk ? `Keyword density is ${density}% (${kwCount} uses).`
      : density > settings.densityMax ? `Keyword density is ${density}%, which reads as keyword stuffing. Keep it under ${settings.densityMax}%.`
      : `Keyword density is ${density}% (${kwCount} uses). Aim for ${settings.densityMin}-${settings.densityMax}% (about ${Math.ceil((words * settings.densityMin) / 100)} uses).`);
  add("url-length", "additional", 2, input.slug.length <= 75 ? 1 : 0,
    input.slug.length <= 75 ? `URL slug is ${input.slug.length} characters.` : `URL slug is ${input.slug.length} characters. Keep it to 75 or fewer.`);
  add("external-link", "additional", 3, externalFollow.length ? 1 : external.length ? 0.5 : 0,
    externalFollow.length ? `Links out to ${externalFollow.length} external source${externalFollow.length === 1 ? "" : "s"}.`
      : external.length ? "All external links are nofollow. Add one do-follow link to a trusted source."
      : "Link out to at least one trusted external source.");
  add("internal-link", "additional", 4, internal.length >= 2 ? 1 : internal.length ? 0.5 : 0,
    internal.length >= 2 ? `Has ${internal.length} internal links.` : internal.length ? "Has 1 internal link. Add at least one more to related posts." : "Add internal links to related posts on this site.");
  const reused = !!kw && (input.otherFocusKeywords ?? []).some((k) => norm(k) === norm(kw));
  add("kw-unique", "additional", 3, kw && !reused ? 1 : 0,
    !kw ? noKw : reused ? "Another post already targets this focus keyword. Pick a different one to avoid competing with yourself." : "Focus keyword isn't used by any other post.");
  const secOk = secondaries.length > 0 && secondaryStats.every((s) => s.count > 0);
  add("secondary-keywords", "additional", 2, secOk ? 1 : secondaryStats.some((s) => s.count > 0) ? 0.5 : 0,
    !secondaries.length ? "Add a secondary keyword (the pipeline always targets two)."
      : secOk ? `Secondary keyword${secondaries.length > 1 ? "s" : ""} used in the content.`
      : `Use ${secondaryStats.filter((s) => !s.count).map((s) => `“${s.keyword}”`).join(", ")} in the content.`);
  const h1 = headings.some((h) => h.level === 1);
  add("no-h1", "additional", 2, h1 ? 0 : 1, h1 ? "Remove the H1 from the content. The post title is already the H1." : "No extra H1 in the content.");

  /* Title readability: 8 */
  const pos = kw ? norm(effectiveTitle).indexOf(norm(kw)) : -1;
  add("kw-title-start", "title", 3, pos >= 0 && pos <= effectiveTitle.length / 2 ? 1 : 0,
    !kw ? noKw : pos >= 0 && pos <= effectiveTitle.length / 2 ? "Focus keyword is near the start of the SEO title." : "Move the focus keyword towards the start of the SEO title.");
  const titleWords = norm(effectiveTitle).split(/[^a-z-]+/);
  const power = POWER_WORDS.find((w) => titleWords.includes(w));
  add("title-power-word", "title", 3, power ? 1 : 0,
    power ? `Title uses a power word (“${power}”).` : "Add a power or sentiment word to the title (easy, hearty, ultimate…).");
  add("title-number", "title", 2, /\d/.test(effectiveTitle) ? 1 : 0,
    /\d/.test(effectiveTitle) ? "Title contains a number." : "Add a number to the title (minutes, servings, steps…).");

  /* Content readability: 12 */
  add("short-paragraphs", "readability", 4, longestParagraph <= 120 ? 1 : 0,
    longestParagraph <= 120 ? "Paragraphs are short and easy to read." : `Longest paragraph is ${longestParagraph} words. Split paragraphs over 120 words.`);
  add("has-media", "readability", 3, alts.length ? 1 : 0, alts.length ? "Post has an image." : "Add a featured image or an image in the content.");
  add("has-faq", "readability", 3, hasFaq ? 1 : 0, hasFaq ? "Has an FAQ section." : "Add an FAQ section (an H2 like “Frequently asked questions”).");
  add("kw-in-conclusion", "readability", 2, kw && has(conclusion, kw) ? 1 : 0,
    !kw ? noKw : has(conclusion, kw) ? "Focus keyword is in the closing section." : "Mention the focus keyword in the closing section.");

  const score = Math.round(checks.reduce((s, c) => s + c.earned, 0));
  return {
    score,
    checks,
    effectiveTitle,
    effectiveDescription,
    stats: {
      words,
      keywordCount: kwCount,
      density,
      secondary: secondaryStats,
      internalLinks: internal.length,
      externalLinks: external.length,
      images: alts.length,
      headings: subheadings.length,
      longestParagraph,
    },
  };
}

export function scoreTone(score: number | null | undefined, threshold = DEFAULT_SEO_SETTINGS.publishThreshold) {
  if (score == null) return "none" as const;
  if (score >= threshold) return "good" as const;
  if (score >= 50) return "ok" as const;
  return "bad" as const;
}
