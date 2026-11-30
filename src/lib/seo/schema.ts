/**
 * JSON-LD builder. Produces the same @graph shape as the n8n "Generate Schema
 * Payload" node (WebSite, WebPage, Organization, Person, BreadcrumbList, the
 * main entity and an FAQPage when the post has an FAQ section), adapted for
 * recipes. Isomorphic so the editor can preview it.
 */
import { marked, type Tokens } from "marked";
import { htmlToText, markdownToHtml } from "./analyze";

export const SCHEMA_TYPES = ["auto", "Recipe", "Article", "BlogPosting", "NewsArticle", "none"] as const;
export type SchemaType = (typeof SCHEMA_TYPES)[number];

export type SchemaInput = {
  title: string;
  slug: string;
  content: string;
  excerpt?: string | null;
  kind: string;
  type?: string;
  schemaType?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  secondaryKeywords?: string | null;
  canonicalUrl?: string | null;
  image?: string | null;
  imageAlt?: string | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  servings?: string | null;
  publishedAt: Date | string;
  updatedAt: Date | string;
  authorName?: string | null;
  categories?: { name: string; path: string }[];
};

type Section = { heading: string; depth: number; tokens: Tokens.Generic[] };

/** Splits markdown into sections keyed by their heading. */
function sections(md: string): Section[] {
  const out: Section[] = [{ heading: "", depth: 0, tokens: [] }];
  for (const t of marked.lexer(md ?? "")) {
    if (t.type === "heading") out.push({ heading: (t as Tokens.Heading).text, depth: (t as Tokens.Heading).depth, tokens: [] });
    else out.at(-1)!.tokens.push(t as Tokens.Generic);
  }
  return out;
}

function inlineText(md: string) {
  return htmlToText(marked.parseInline(md, { async: false }) as string);
}

function listItems(sec: Section | undefined) {
  if (!sec) return [];
  return sec.tokens
    .filter((t): t is Tokens.List => t.type === "list")
    .flatMap((l) => l.items.map((i) => inlineText(i.text)))
    .filter(Boolean);
}

export function extractFaq(md: string) {
  const secs = sections(md);
  const start = secs.findIndex((s) => s.depth === 2 && /faq|frequently asked|questions/i.test(s.heading));
  if (start < 0) return [];
  const faqs: { question: string; answer: string }[] = [];
  for (const s of secs.slice(start + 1)) {
    if (s.depth <= 2) break;
    const answer = htmlToText(markdownToHtml(s.tokens.map((t) => t.raw).join("")));
    if (s.heading && answer) faqs.push({ question: inlineText(s.heading), answer });
  }
  return faqs;
}

export function extractRecipe(md: string) {
  const secs = sections(md);
  const find = (re: RegExp) => secs.find((s) => re.test(s.heading));
  const ingredients = secs.filter((s) => /ingredient/i.test(s.heading)).flatMap((s) => listItems(s));
  const instructions = listItems(find(/instruction|method|directions|steps/i));
  return { ingredients, instructions };
}

const iso = (n?: number | null) => (n ? `PT${n}M` : undefined);

export function resolveSchemaType(p: Pick<SchemaInput, "schemaType" | "kind" | "type">): Exclude<SchemaType, "auto"> {
  const t = (p.schemaType ?? "auto") as SchemaType;
  if (t !== "auto") return SCHEMA_TYPES.includes(t) ? (t as Exclude<SchemaType, "auto">) : "Article";
  if (p.type === "page") return "none";
  return p.kind === "recipe" ? "Recipe" : "BlogPosting";
}

export function buildJsonLd(p: SchemaInput, site: { url: string; name: string; logo?: string }) {
  const base = site.url.replace(/\/$/, "");
  const pageUrl = p.canonicalUrl || `${base}/${p.slug}`;
  const headline = p.seoTitle || p.title;
  const description = p.metaDescription || p.excerpt || "";
  const image = p.image ? (p.image.startsWith("http") ? p.image : `${base}${p.image}`) : undefined;
  const published = new Date(p.publishedAt).toISOString();
  const modified = new Date(p.updatedAt).toISOString();
  const keywords = [p.focusKeyword, ...(p.secondaryKeywords ?? "").split(",")].map((k) => k?.trim()).filter(Boolean).join(", ") || undefined;
  const author = { "@type": "Person", "@id": `${base}/#author`, name: p.authorName || site.name, url: `${base}/about-author` };
  const org = { "@type": "Organization", "@id": `${base}/#organization`, name: site.name, url: base, logo: site.logo ? `${base}${site.logo}` : undefined };
  const type = resolveSchemaType(p);

  const crumbs = [{ name: "Home", item: base }];
  const cat = [...(p.categories ?? [])].sort((a, b) => b.path.split("/").length - a.path.split("/").length)[0];
  if (cat) crumbs.push({ name: cat.name, item: `${base}/category/${cat.path}` });
  crumbs.push({ name: p.title, item: pageUrl });

  const graph: Record<string, unknown>[] = [
    { "@type": "WebSite", "@id": `${base}/#website`, url: base, name: site.name, publisher: { "@id": `${base}/#organization` } },
    org,
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: headline,
      description,
      isPartOf: { "@id": `${base}/#website` },
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      primaryImageOfPage: image ? { "@type": "ImageObject", url: image, caption: p.imageAlt || p.title } : undefined,
      datePublished: published,
      dateModified: modified,
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.item })),
    },
  ];

  if (type !== "none") {
    graph.push(author);
    const common = {
      "@id": `${pageUrl}#${type === "Recipe" ? "recipe" : "article"}`,
      mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
      description,
      image: image ? [image] : undefined,
      author: { "@id": `${base}/#author` },
      publisher: { "@id": `${base}/#organization` },
      datePublished: published,
      dateModified: modified,
      keywords,
    };
    if (type === "Recipe") {
      const { ingredients, instructions } = extractRecipe(p.content);
      const total = (p.prepMinutes ?? 0) + (p.cookMinutes ?? 0);
      graph.push({
        "@type": "Recipe",
        ...common,
        name: p.title,
        prepTime: iso(p.prepMinutes),
        cookTime: iso(p.cookMinutes),
        totalTime: iso(total || null),
        recipeYield: p.servings ?? undefined,
        recipeCategory: cat?.name,
        recipeCuisine: undefined,
        suitableForDiet: "https://schema.org/VeganDiet",
        recipeIngredient: ingredients.length ? ingredients : undefined,
        recipeInstructions: instructions.length ? instructions.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })) : undefined,
      });
    } else {
      graph.push({ "@type": type, ...common, headline: headline.slice(0, 110), articleSection: cat?.name, wordCount: undefined });
    }
  }

  const faq = extractFaq(p.content);
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
