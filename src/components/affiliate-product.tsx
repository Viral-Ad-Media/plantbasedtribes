import type { Product } from "@/db/schema";

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const color = (v: string | null | undefined, fallback: string) => (v && HEX.test(v.trim()) ? v.trim() : fallback);

/** Readable text (white or ink) for a given background hex. */
function onColor(hex: string) {
  let h = hex.slice(1);
  if (h.length <= 4) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.4 ? "#1d2419" : "#ffffff";
}

function Stars({ rating }: { rating: string }) {
  const value = Number.parseFloat(rating);
  if (!Number.isFinite(value)) return <p className="ap-rating-text">{rating}</p>;
  const outOf = /\/\s*10/.test(rating) ? 10 : 5;
  const five = Math.max(0, Math.min(5, (value / outOf) * 5));
  return (
    <p className="ap-rating" aria-label={`Rated ${value} out of ${outOf}`}>
      <span className="ap-stars" aria-hidden="true">
        <span className="ap-stars-fill" style={{ width: `${(five / 5) * 100}%` }}>★★★★★</span>★★★★★
      </span>
      <span className="ap-rating-num">{value.toFixed(1).replace(/\.0$/, "")}</span>
    </p>
  );
}

const lines = (s: string | null | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);

/**
 * An affiliate product block, inserted in a post with [product id="N"].
 * Layouts: horizontal (image beside text), vertical (image on top), compact (one line).
 * Colours come from the product's accent and button colours set in the admin.
 */
export function AffiliateProduct({ product: p }: { product: Product }) {
  const accent = color(p.accentColor, "#f9c30c");
  const button = color(p.buttonColor, "#184906");
  const rel = p.sponsored ? "sponsored nofollow noopener" : "noopener";
  const href = `/go/${p.id}`;
  const layout = (["horizontal", "vertical", "compact"] as const).includes(p.layout as "horizontal")
    ? (p.layout as "horizontal" | "vertical" | "compact")
    : "horizontal";
  const pros = lines(p.pros);
  const cons = lines(p.cons);
  const style = {
    "--ap-accent": accent,
    "--ap-on-accent": onColor(accent),
    "--ap-button": button,
    "--ap-on-button": onColor(button),
  } as React.CSSProperties;

  const cta = (
    <a href={href} target="_blank" rel={rel} className="ap-button">
      {p.buttonText || "Check price"}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    </a>
  );

  const image = p.image ? (
    <a href={href} target="_blank" rel={rel} className="ap-image" tabIndex={-1} aria-hidden="true">
      {/* Product images can live on any affiliate's CDN, so a plain img avoids next/image domain config. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt={p.imageAlt || p.name} loading="lazy" />
    </a>
  ) : null;

  if (layout === "compact") {
    return (
      <aside className="ap ap-compact not-prose" style={style} aria-label={`Product: ${p.name}`}>
        {image}
        <div className="min-w-0 flex-1">
          {p.badge && <span className="ap-badge-inline">{p.badge}</span>}
          <p className="ap-name">
            <a href={href} target="_blank" rel={rel}>{p.name}</a>
          </p>
          <div className="ap-meta">
            {p.rating && <Stars rating={p.rating} />}
            {p.price && <span className="ap-price">{p.price}</span>}
          </div>
        </div>
        {cta}
      </aside>
    );
  }

  return (
    <aside className={`ap ap-${layout} not-prose`} style={style} aria-label={`Product: ${p.name}`}>
      {p.badge && <span className="ap-badge">{p.badge}</span>}
      {image}
      <div className="ap-body">
        <p className="ap-name">
          <a href={href} target="_blank" rel={rel}>{p.name}</a>
        </p>
        {p.rating && <Stars rating={p.rating} />}
        {p.description && <p className="ap-desc">{p.description}</p>}
        {(pros.length > 0 || cons.length > 0) && (
          <div className="ap-proscons">
            {pros.length > 0 && (
              <div>
                <p className="ap-list-title">What we like</p>
                <ul className="ap-pros">{pros.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            )}
            {cons.length > 0 && (
              <div>
                <p className="ap-list-title">Keep in mind</p>
                <ul className="ap-cons">{cons.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            )}
          </div>
        )}
        <div className="ap-cta">
          {p.price && <span className="ap-price">{p.price}</span>}
          {cta}
        </div>
        {p.sponsored && <p className="ap-disclosure">Affiliate link. We may earn a small commission at no extra cost to you.</p>}
      </div>
    </aside>
  );
}
