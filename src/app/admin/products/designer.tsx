"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { productHtml } from "@/lib/product-html";
import { MediaPicker } from "../_components/media-picker";
import { saveProduct, type ProductInput } from "./actions";

const DEFAULT: ProductInput = {
  name: "",
  url: "",
  image: "",
  imageAlt: "",
  description: "",
  price: "",
  rating: "",
  pros: "",
  cons: "",
  buttonText: "Check price",
  badge: "",
  layout: "horizontal",
  buttonColor: "#184906",
  accentColor: "#f9c30c",
  sponsored: true,
};

export function ProductDesigner({ id, initial }: { id: number | null; initial?: ProductInput }) {
  const router = useRouter();
  const [p, setP] = useState<ProductInput>(initial ?? DEFAULT);
  const [pick, setPick] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setP((c) => ({ ...c, [k]: v }));
  const html = productHtml({ ...p, id: id ?? 0, image: p.image || null, imageAlt: p.imageAlt || null, price: p.price || null, rating: p.rating || null, badge: p.badge || null, name: p.name || "Product name" });

  return (
    <div className="wp-editor-grid">
      <div className="min-w-0 space-y-5">
        {error && <div className="wp-notice wp-notice-error"><p>{error}</p></div>}
        {saved && <div className="wp-notice wp-notice-success"><p>{saved}</p></div>}
        <div className="wp-postbox">
          <h2>Product</h2>
          <div className="inside grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 md:col-span-2">Product name<input type="text" value={p.name} onChange={(e) => set("name", e.target.value)} /></label>
            <label className="flex flex-col gap-1 md:col-span-2">
              Product URL (your affiliate link)
              <input type="url" placeholder="https://…" value={p.url} onChange={(e) => set("url", e.target.value)} />
              <span className="description">The image and the button both link here (through /go/{id ?? "N"} for click counting).</span>
            </label>
            <label className="flex flex-col gap-1">Price<input type="text" placeholder="$24.99" value={p.price ?? ""} onChange={(e) => set("price", e.target.value)} /></label>
            <label className="flex flex-col gap-1">Rating<input type="text" placeholder="★★★★☆ 4.5/5" value={p.rating ?? ""} onChange={(e) => set("rating", e.target.value)} /></label>
            <label className="flex flex-col gap-1 md:col-span-2">Short description<textarea rows={3} value={p.description} onChange={(e) => set("description", e.target.value)} /></label>
            <label className="flex flex-col gap-1">Pros (one per line)<textarea rows={4} value={p.pros} onChange={(e) => set("pros", e.target.value)} /></label>
            <label className="flex flex-col gap-1">Cons (one per line)<textarea rows={4} value={p.cons} onChange={(e) => set("cons", e.target.value)} /></label>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Live preview</h2>
          <div className="inside bg-[#faf8f3] !m-0 p-5" style={{ fontFamily: "var(--font-text), system-ui, sans-serif" }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </div>
      <aside>
        <div className="wp-postbox">
          <h2>Publish</h2>
          <div className="misc">
            {id && <div>Shortcode: <code>[product id=&quot;{id}&quot;]</code></div>}
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={p.sponsored} onChange={(e) => set("sponsored", e.target.checked)} />
              Mark links as sponsored (rel=&quot;sponsored nofollow&quot;)
            </label>
          </div>
          <div className="major">
            <span />
            <button
              type="button"
              className="wp-btn wp-btn-primary wp-btn-lg"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  setError(null);
                  setSaved(null);
                  const res = await saveProduct(id, p);
                  if (!res.ok) return setError(res.error);
                  if (!id) router.replace(`/admin/products/${res.id}?saved=1`);
                  else setSaved("Product updated.");
                })
              }
            >
              {pending ? "Saving…" : id ? "Update" : "Save Product"}
            </button>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Product image</h2>
          <div className="inside space-y-2">
            {p.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.image} alt="" className="w-full border border-[#dcdcde] object-contain" />
            ) : (
              <p className="description">No image yet.</p>
            )}
            <div className="flex gap-2">
              <button type="button" className="wp-btn" onClick={() => setPick(true)}>{p.image ? "Replace image" : "Set product image"}</button>
              {p.image && <button type="button" className="wp-link-delete" onClick={() => set("image", "")}>Remove</button>}
            </div>
            <label className="flex flex-col gap-1">Image URL (or paste a merchant image link)<input type="text" value={p.image ?? ""} onChange={(e) => set("image", e.target.value)} /></label>
            <label className="flex flex-col gap-1">Alt text<input type="text" value={p.imageAlt ?? ""} onChange={(e) => set("imageAlt", e.target.value)} /></label>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Design</h2>
          <div className="inside space-y-3">
            <fieldset>
              <legend className="mb-1">Layout</legend>
              {(["horizontal", "vertical", "compact"] as const).map((l) => (
                <label key={l} className="flex items-center gap-1.5 capitalize">
                  <input type="radio" name="layout" checked={p.layout === l} onChange={() => set("layout", l)} />
                  {l === "horizontal" ? "Horizontal (image left)" : l === "vertical" ? "Vertical card" : "Compact row"}
                </label>
              ))}
            </fieldset>
            <label className="flex flex-col gap-1">Button text<input type="text" value={p.buttonText} onChange={(e) => set("buttonText", e.target.value)} /></label>
            <label className="flex flex-col gap-1">Badge (optional)<input type="text" placeholder="Best overall" value={p.badge ?? ""} onChange={(e) => set("badge", e.target.value)} /></label>
            <label className="flex items-center justify-between gap-2">Button colour<input type="color" value={p.buttonColor} onChange={(e) => set("buttonColor", e.target.value)} /></label>
            <label className="flex items-center justify-between gap-2">Accent colour<input type="color" value={p.accentColor} onChange={(e) => set("accentColor", e.target.value)} /></label>
          </div>
        </div>
      </aside>
      {pick && (
        <MediaPicker
          title="Product image"
          button="Use image"
          onClose={() => setPick(false)}
          onSelect={([m]) => {
            set("image", m.url);
            if (!p.imageAlt) set("imageAlt", m.alt || p.name);
            setPick(false);
          }}
        />
      )}
    </div>
  );
}
