/** Affiliate product block markup. Pure, so the admin designer can preview it live. */
export type ProductBlock = {
  id: number;
  name: string;
  image: string | null;
  imageAlt: string | null;
  description: string;
  price: string | null;
  rating: string | null;
  pros: string;
  cons: string;
  buttonText: string;
  badge: string | null;
  layout: string;
  buttonColor: string;
  accentColor: string;
  sponsored: boolean;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const color = (c: string, fallback: string) => (/^#[0-9a-f]{3,8}$/i.test(c) ? c : fallback);

export function productHtml(p: ProductBlock) {
  const rel = p.sponsored ? "sponsored nofollow noopener" : "noopener";
  const list = (s: string, cls: string) => {
    const items = s.split("\n").map((x) => x.trim()).filter(Boolean);
    return items.length ? `<ul class="${cls}">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
  };
  return `<div class="pb-product pb-product-${p.layout}" style="--pb-accent:${color(p.accentColor, "#f9c30c")};--pb-button:${color(p.buttonColor, "#184906")}">
${p.badge ? `<span class="pb-product-badge">${esc(p.badge)}</span>` : ""}
${p.image ? `<a class="pb-product-image" href="/go/${p.id}" target="_blank" rel="${rel}"><img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}" loading="lazy"></a>` : ""}
<div class="pb-product-body"><p class="pb-product-name">${esc(p.name)}</p>
${p.rating ? `<p class="pb-product-rating">${esc(p.rating)}</p>` : ""}
${p.description ? `<p class="pb-product-desc">${esc(p.description)}</p>` : ""}
${list(p.pros, "pb-product-pros")}${list(p.cons, "pb-product-cons")}
<p class="pb-product-cta">${p.price ? `<span class="pb-product-price">${esc(p.price)}</span>` : ""}<a class="pb-button pb-button-primary" href="/go/${p.id}" target="_blank" rel="${rel}">${esc(p.buttonText)}</a></p></div></div>`;
}
