import "server-only";
import { inArray } from "drizzle-orm";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { db, schema } from "@/db";
import type { Product } from "@/db/schema";
import { htmlToText, slugify } from "@/lib/seo/analyze";

/*
 * Post body renderer. Markdown plus a few WordPress-style shortcodes:
 *   [product id="3"]                                  affiliate product block
 *   [gallery ids="4,5,6" columns="3"]                 image gallery from the media library
 *   [columns] … [col] … [/col] … [/columns]           2-4 column layout (markdown inside)
 *   [button url="/x" style="primary|outline" align="left|center"]Label[/button]
 *   [embed url="https://youtu.be/…"]                  YouTube / Vimeo
 */

export type TocItem = { id: string; text: string; level: 2 | 3 };
export type BodySegment = { type: "html"; html: string } | { type: "product"; product: Product };

const attr = (s: string, name: string) => s.match(new RegExp(`${name}\\s*=\\s*["“]([^"”]*)["”]`, "i"))?.[1];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function embedUrl(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

const md = (s: string) => marked.parse(s, { async: false }) as string;

function expand(src: string, media: Map<number, { url: string; alt: string }>) {
  let out = src.replace(/\[columns\]([\s\S]*?)\[\/columns\]/gi, (_, inner: string) => {
    const cols = [...inner.matchAll(/\[col\]([\s\S]*?)\[\/col\]/gi)].map((m) => m[1].trim());
    return `\n\n<div class="pb-columns pb-columns-${Math.min(4, Math.max(1, cols.length))}">${cols
      .map((c) => `<div class="pb-col">${md(c)}</div>`)
      .join("")}</div>\n\n`;
  });
  out = out.replace(/\[gallery([^\]]*)\]/gi, (_, a: string) => {
    const ids = (attr(a, "ids") ?? "").split(",").map((x) => Number(x.trim())).filter(Number.isInteger);
    const columns = Math.min(5, Math.max(1, Number(attr(a, "columns")) || 3));
    const figs = ids
      .map((id) => media.get(id))
      .filter(Boolean)
      .map((m) => `<figure><img src="${esc(m!.url)}" alt="${esc(m!.alt)}" loading="lazy"></figure>`)
      .join("");
    return figs ? `\n\n<div class="pb-gallery pb-gallery-${columns}">${figs}</div>\n\n` : "";
  });
  out = out.replace(/\[button([^\]]*)\]([\s\S]*?)\[\/button\]/gi, (_, a: string, label: string) => {
    const url = attr(a, "url") ?? "#";
    const style = attr(a, "style") === "outline" ? "outline" : "primary";
    const align = ["center", "right"].includes(attr(a, "align") ?? "") ? attr(a, "align") : "left";
    const external = /^https?:\/\//.test(url);
    return `\n\n<p class="pb-button-wrap pb-align-${align}"><a class="pb-button pb-button-${style}" href="${esc(url)}"${external ? ' target="_blank" rel="noopener"' : ""}>${esc(label.trim())}</a></p>\n\n`;
  });
  out = out.replace(/\[embed([^\]]*)\]/gi, (_, a: string) => {
    const src = embedUrl(attr(a, "url") ?? "");
    return src ? `\n\n<div class="pb-embed"><iframe src="${src}" title="Embedded video" loading="lazy" allowfullscreen></iframe></div>\n\n` : "";
  });
  return out;
}

const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "figure", "figcaption", "iframe"]),
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    "*": ["class", "id"],
    a: ["href", "name", "target", "rel", "title"],
    img: ["src", "alt", "title", "width", "height", "loading"],
    iframe: ["src", "title", "loading", "allowfullscreen"],
  },
  allowedIframeHostnames: ["www.youtube-nocookie.com", "www.youtube.com", "player.vimeo.com"],
  allowedSchemes: ["http", "https", "mailto"],
};

function addHeadingIds(html: string, toc: TocItem[], used: Set<string>) {
  return html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, level: string, inner: string) => {
    const text = htmlToText(inner);
    let id = slugify(text) || "section";
    for (let i = 2; used.has(id); i++) id = `${slugify(text)}-${i}`;
    used.add(id);
    toc.push({ id, text, level: Number(level) as 2 | 3 });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
}

export function productIds(markdown: string) {
  return [...markdown.matchAll(/\[product[^\]]*id\s*=\s*["“]?(\d+)/gi)].map((m) => Number(m[1]));
}

export async function renderPostBody(markdown: string): Promise<{ segments: BodySegment[]; toc: TocItem[] }> {
  const pIds = productIds(markdown);
  const gIds = [...markdown.matchAll(/\[gallery[^\]]*ids\s*=\s*["“]([^"”]*)/gi)].flatMap((m) => m[1].split(",").map((x) => Number(x.trim())));
  const [products, mediaRows] = await Promise.all([
    pIds.length ? db.select().from(schema.product).where(inArray(schema.product.id, pIds)) : [],
    gIds.length ? db.select({ id: schema.media.id, url: schema.media.url, alt: schema.media.alt }).from(schema.media).where(inArray(schema.media.id, gIds)) : [],
  ]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const media = new Map(mediaRows.map((m) => [m.id, m]));

  const toc: TocItem[] = [];
  const used = new Set<string>();
  const segments: BodySegment[] = [];
  const parts = markdown.split(/(\[product[^\]]*\])/gi);
  for (const part of parts) {
    const pm = part.match(/^\[product[^\]]*id\s*=\s*["“]?(\d+)/i);
    if (pm) {
      const product = byId.get(Number(pm[1]));
      if (product) segments.push({ type: "product", product });
      continue;
    }
    if (!part.trim()) continue;
    const html = addHeadingIds(sanitizeHtml(md(expand(part, media)), SANITIZE), toc, used);
    segments.push({ type: "html", html });
  }
  return { segments, toc };
}

/** Plain HTML version (products rendered as simple cards), for previews and feeds. */
export async function renderPostHtml(markdown: string) {
  const { segments, toc } = await renderPostBody(markdown);
  const html = segments
    .map((s) => (s.type === "html" ? s.html : productHtml(s.product)))
    .join("\n");
  return { html, toc };
}

export function productHtml(p: Product) {
  const rel = p.sponsored ? "sponsored nofollow noopener" : "noopener";
  const list = (s: string, cls: string) => {
    const items = s.split("\n").map((x) => x.trim()).filter(Boolean);
    return items.length ? `<ul class="${cls}">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  };
  return `<div class="pb-product pb-product-${p.layout}" style="--pb-accent:${esc(p.accentColor)};--pb-button:${esc(p.buttonColor)}">
${p.badge ? `<span class="pb-product-badge">${esc(p.badge)}</span>` : ""}
${p.image ? `<a class="pb-product-image" href="/go/${p.id}" target="_blank" rel="${rel}"><img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}" loading="lazy"></a>` : ""}
<div class="pb-product-body"><p class="pb-product-name">${esc(p.name)}</p>
${p.rating ? `<p class="pb-product-rating">${esc(p.rating)}</p>` : ""}
${p.description ? `<p class="pb-product-desc">${esc(p.description)}</p>` : ""}
${list(p.pros, "pb-product-pros")}${list(p.cons, "pb-product-cons")}
<p class="pb-product-cta">${p.price ? `<span class="pb-product-price">${esc(p.price)}</span>` : ""}<a class="pb-button pb-button-primary" href="/go/${p.id}" target="_blank" rel="${rel}">${esc(p.buttonText)}</a></p></div></div>`;
}
