"use client";

import { useMemo, useState } from "react";
import { GROUP_LABELS, scoreTone, type CheckGroup, type SeoResult, type SeoSettings } from "@/lib/seo/analyze";
import { buildJsonLd, resolveSchemaType, SCHEMA_TYPES } from "@/lib/seo/schema";
import type { PostPayload } from "../posts/actions";

type Props = {
  p: PostPayload;
  set: <K extends keyof PostPayload>(k: K, v: PostPayload[K]) => void;
  result: SeoResult;
  settings: SeoSettings;
  site: { url: string; name: string };
  onPickOgImage: () => void;
};

function Meter({ len, min, max }: { len: number; min: number; max: number }) {
  const pct = Math.min(100, (len / max) * 100);
  const color = len === 0 ? "#e5e5e5" : len < min ? "#f39c12" : len <= max ? "#10ac84" : "#e74c3c";
  return (
    <div className="char-meter" aria-hidden>
      <i style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

const ROBOTS = ["noindex", "nofollow", "noarchive", "noimageindex", "nosnippet"] as const;

export function SeoPanel({ p, set, result, settings, site, onPickOgImage }: Props) {
  const [tab, setTab] = useState<"general" | "advanced" | "schema" | "social">("general");
  const [editSnippet, setEditSnippet] = useState(false);
  const tone = scoreTone(result.score, settings.publishThreshold);
  const robots = (p.robots || "index,follow").split(",").map((r) => r.trim());
  const toggleRobot = (r: string, on: boolean) => {
    const next = new Set(robots.filter((x) => x !== "index" && x !== "follow"));
    if (on) next.add(r);
    else next.delete(r);
    const list = [...next];
    if (!list.includes("noindex")) list.unshift("index");
    if (!list.includes("nofollow")) list.splice(1, 0, "follow");
    set("robots", list.join(","));
  };
  const groups = (["basic", "additional", "title", "readability"] as CheckGroup[]).map((g) => ({
    g,
    checks: result.checks.filter((c) => c.group === g),
  }));
  const host = site.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const jsonLd = useMemo(
    () =>
      tab === "schema"
        ? JSON.stringify(
            buildJsonLd({ ...p, publishedAt: p.publishedAt ?? new Date(), updatedAt: new Date(), categories: [] }, { url: site.url, name: site.name }),
            null,
            2,
          )
        : "",
    [tab, p, site],
  );

  return (
    <div className="wp-postbox">
      <div className="hndle">
        <span className="flex items-center gap-2">
          SEO
          <span className={`seo-badge ${tone}`}>{result.score} / 100</span>
        </span>
        <span className="text-[12px] font-normal text-[#646970]">
          {result.score >= settings.publishThreshold ? "Ready to publish" : `Needs ${settings.publishThreshold}+ to publish`}
        </span>
      </div>
      <div role="tablist" className="wp-tabs px-2 pt-2">
        {(["general", "advanced", "schema", "social"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="capitalize">
            {t}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <div>
          <div className="inside space-y-3">
            <div className="flex flex-wrap items-start gap-4">
              <div className={`seo-ring ${tone === "none" ? "bad" : tone}`} style={{ ["--p" as string]: result.score }}>
                <span>{result.score}</span>
              </div>
              <div className="serp min-w-0 flex-1">
                <div className="url">{host} › {p.slug || "…"}</div>
                <div className="title">{result.effectiveTitle.length > 60 ? `${result.effectiveTitle.slice(0, 57)}…` : result.effectiveTitle || "Title"}</div>
                <div className="desc">
                  {result.effectiveDescription
                    ? result.effectiveDescription.length > 160
                      ? `${result.effectiveDescription.slice(0, 157)}…`
                      : result.effectiveDescription
                    : <em>Add a meta description to control what search engines show here.</em>}
                </div>
              </div>
            </div>
            <button type="button" className="wp-btn" onClick={() => setEditSnippet((v) => !v)}>
              {editSnippet ? "Close snippet editor" : "Edit Snippet"}
            </button>
            {editSnippet && (
              <div className="space-y-3 rounded-sm border border-[#dcdcde] bg-[#f6f7f7] p-3">
                <label className="block">
                  <span className="flex justify-between font-semibold">
                    SEO title <span className="font-normal text-[#646970]">{result.effectiveTitle.length} / {settings.titleMax}</span>
                  </span>
                  <input type="text" className="large-text" placeholder={result.effectiveTitle} value={p.seoTitle ?? ""} onChange={(e) => set("seoTitle", e.target.value)} />
                  <Meter len={result.effectiveTitle.length} min={settings.titleMin} max={settings.titleMax} />
                </label>
                <label className="block">
                  <span className="font-semibold">Permalink</span>
                  <input type="text" className="large-text" value={p.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))} />
                  <Meter len={p.slug.length} min={1} max={75} />
                </label>
                <label className="block">
                  <span className="flex justify-between font-semibold">
                    Meta description <span className="font-normal text-[#646970]">{result.effectiveDescription.length} / {settings.descriptionMax}</span>
                  </span>
                  <textarea rows={3} className="large-text" placeholder={p.excerpt} value={p.metaDescription ?? ""} onChange={(e) => set("metaDescription", e.target.value)} />
                  <Meter len={result.effectiveDescription.length} min={settings.descriptionMin} max={settings.descriptionMax} />
                </label>
              </div>
            )}
            <label className="block">
              <span className="font-semibold">Focus keyword</span>
              <input type="text" className="large-text" placeholder="e.g. lentil soup" value={p.focusKeyword ?? ""} onChange={(e) => set("focusKeyword", e.target.value)} />
            </label>
            <label className="block">
              <span className="font-semibold">Secondary keywords</span>
              <input
                type="text"
                className="large-text"
                placeholder="e.g. red lentil soup, vegan lentil soup"
                value={p.secondaryKeywords ?? ""}
                onChange={(e) => set("secondaryKeywords", e.target.value)}
              />
              <span className="description block">
                Comma separated. Density {result.stats.density}% ({result.stats.keywordCount}×) ·{" "}
                {result.stats.secondary.map((s) => `${s.keyword}: ${s.count}×`).join(" · ") || "no secondary keyword yet"}
              </span>
            </label>
          </div>
          {groups.map(({ g, checks }) => {
            const errors = checks.filter((c) => c.status !== "pass").length;
            return (
              <details key={g} className="seo-group" open={errors > 0}>
                <summary>
                  {GROUP_LABELS[g]}
                  <span className={`seo-badge ${errors ? "bad" : "good"}`}>{errors ? `${errors} error${errors === 1 ? "" : "s"}` : "All good"}</span>
                </summary>
                <div>
                  {checks.map((c) => (
                    <div key={c.id} className={`seo-check ${c.status}`}>
                      <span className="icon" aria-label={c.status}>{c.status === "pass" ? "✓" : c.status === "warn" ? "!" : "✕"}</span>
                      <span className="flex-1">{c.message}</span>
                      <span className="text-[11px] text-[#a7aaad]">{c.earned}/{c.weight}</span>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      )}

      {tab === "advanced" && (
        <div className="inside space-y-4">
          <fieldset>
            <legend className="font-semibold">Robots meta</legend>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5">
              {ROBOTS.map((r) => (
                <label key={r} className="flex items-center gap-1.5">
                  <input type="checkbox" checked={robots.includes(r)} onChange={(e) => toggleRobot(r, e.target.checked)} />
                  {r === "noindex" ? "No Index" : r === "nofollow" ? "No Follow" : r === "noarchive" ? "No Archive" : r === "noimageindex" ? "No Image Index" : "No Snippet"}
                </label>
              ))}
            </div>
            <p className="description">Current value: <code>{p.robots}</code></p>
          </fieldset>
          <label className="block">
            <span className="font-semibold">Canonical URL</span>
            <input type="text" className="large-text" placeholder={`${site.url.replace(/\/$/, "")}/${p.slug}`} value={p.canonicalUrl ?? ""} onChange={(e) => set("canonicalUrl", e.target.value)} />
            <span className="description block">Leave blank to use this post&apos;s own URL.</span>
          </label>
        </div>
      )}

      {tab === "schema" && (
        <div className="inside space-y-3">
          <label className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Schema type</span>
            <select value={p.schemaType} onChange={(e) => set("schemaType", e.target.value as PostPayload["schemaType"])}>
              {SCHEMA_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === "auto" ? `Automatic (${resolveSchemaType(p)})` : t === "none" ? "None" : t}
                </option>
              ))}
            </select>
          </label>
          <p className="description">
            Recipes get ingredients and steps from the “Ingredients” and “Instructions” lists. An FAQ section becomes FAQPage schema. Breadcrumbs, WebPage,
            WebSite and Organization are always included.
          </p>
          <pre className="max-h-96 overflow-auto rounded-sm bg-[#1d2327] p-3 text-[12px] leading-snug text-[#f0f0f1]">{jsonLd}</pre>
        </div>
      )}

      {tab === "social" && (
        <div className="inside space-y-3">
          <p className="description">Used by Facebook, X/Twitter, LinkedIn and messaging apps. Blank fields fall back to the SEO title, description and featured image.</p>
          <label className="block">
            <span className="font-semibold">Social title</span>
            <input type="text" className="large-text" placeholder={result.effectiveTitle} value={p.ogTitle ?? ""} onChange={(e) => set("ogTitle", e.target.value)} />
          </label>
          <label className="block">
            <span className="font-semibold">Social description</span>
            <textarea rows={2} className="large-text" placeholder={result.effectiveDescription} value={p.ogDescription ?? ""} onChange={(e) => set("ogDescription", e.target.value)} />
          </label>
          <div>
            <span className="font-semibold">Social image</span>
            <div className="mt-1 flex items-center gap-2">
              {(p.ogImage || p.image) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.ogImage || p.image!} alt="" className="h-16 w-28 object-cover" />
              )}
              <button type="button" className="wp-btn" onClick={onPickOgImage}>Choose image</button>
              {p.ogImage && (
                <button type="button" className="wp-link-delete" onClick={() => set("ogImage", "")}>Use featured image</button>
              )}
            </div>
          </div>
          <div className="max-w-md overflow-hidden rounded-sm border border-[#dcdcde]">
            {(p.ogImage || p.image) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.ogImage || p.image!} alt="" className="aspect-[1.91/1] w-full object-cover" />
            )}
            <div className="bg-[#f2f3f5] p-3">
              <div className="text-[12px] uppercase text-[#606770]">{host}</div>
              <div className="font-semibold text-[#1d2129]">{p.ogTitle || result.effectiveTitle}</div>
              <div className="line-clamp-2 text-[#606770]">{p.ogDescription || result.effectiveDescription}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
