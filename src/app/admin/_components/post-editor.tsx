"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { analyzeSeo, slugify, type SeoSettings } from "@/lib/seo/analyze";
import { autosavePost, discardAutosave, previewMarkdown, savePost, trashPost, type PostPayload, type SaveIntent } from "../posts/actions";
import { MediaPicker } from "./media-picker";
import { SeoPanel } from "./seo-panel";
import type { MediaItem } from "../media/actions";

export type EditorProps = {
  id: number | null;
  initial: PostPayload;
  status: string;
  categories: { id: number; name: string; depth: number }[];
  selectedCategories: number[];
  allTags: string[];
  products: { id: number; name: string }[];
  seo: SeoSettings;
  otherKeywords: string[];
  site: { url: string; name: string };
  canPublish: boolean;
  revisionCount: number;
  autosave: { data: PostPayload; at: string } | null;
  message?: string;
};

type Modal = null | "featured" | "image" | "gallery" | "og";

export function PostEditor(props: EditorProps) {
  const router = useRouter();
  const [p, setP] = useState<PostPayload>(props.initial);
  const [cats, setCats] = useState<number[]>(props.selectedCategories);
  const [slugTouched, setSlugTouched] = useState(!!props.id);
  const [editingSlug, setEditingSlug] = useState(false);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [preview, setPreview] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "warning"; text: string; items?: string[] } | null>(
    props.message ? { type: "success", text: props.message } : null,
  );
  const [autosave, setAutosave] = useState(props.autosave);
  const [lastAutosave, setLastAutosave] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const [tagInput, setTagInput] = useState("");
  const ta = useRef<HTMLTextAreaElement>(null);
  const isPost = p.type === "post";

  const set = useCallback(<K extends keyof PostPayload>(k: K, v: PostPayload[K]) => {
    setP((cur) => ({ ...cur, [k]: v }));
    setDirty(true);
  }, []);

  const result = useMemo(
    () => analyzeSeo({ ...p, siteName: props.site.name, siteUrl: props.site.url, otherFocusKeywords: props.otherKeywords }, props.seo),
    [p, props.site, props.otherKeywords, props.seo],
  );
  const gated = isPost && result.score < props.seo.publishThreshold;

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // Autosave every 30 seconds while there are unsaved changes (existing posts).
  const latest = useRef(p);
  latest.current = { ...p, categoryIds: cats };
  useEffect(() => {
    if (!props.id || !dirty) return;
    const t = setTimeout(async () => {
      const r = await autosavePost(props.id!, latest.current);
      if (r.ok) setLastAutosave(new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    }, 30_000);
    return () => clearTimeout(t);
  }, [p, cats, dirty, props.id]);

  useEffect(() => {
    if (tab !== "preview") return;
    let live = true;
    previewMarkdown(p.content).then((h) => live && setPreview(h));
    return () => {
      live = false;
    };
  }, [tab, p.content]);

  function save(intent: SaveIntent) {
    setNotice(null);
    start(async () => {
      const res = await savePost(props.id, { ...p, categoryIds: cats }, intent);
      if (res.ok) {
        setDirty(false);
        if (!props.id) router.replace(`/admin/posts/${res.id}?message=${encodeURIComponent(res.message)}`);
        else {
          setNotice({ type: "success", text: res.message });
          router.refresh();
        }
      } else {
        if (res.id && !props.id) {
          setDirty(false);
          router.replace(`/admin/posts/${res.id}?message=${encodeURIComponent(res.error)}`);
          return;
        }
        if (res.id) {
          setDirty(false);
          router.refresh();
        }
        setNotice({ type: res.id ? "warning" : "error", text: res.error, items: res.failing });
      }
    });
  }

  /* ---------- markdown toolbar ---------- */
  function wrap(before: string, after = before, placeholder = "text") {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    set("content", next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  }
  function insertBlock(block: string) {
    const el = ta.current;
    const value = p.content;
    const at = el ? el.selectionEnd : value.length;
    const pre = value.slice(0, at);
    const glue = pre && !pre.endsWith("\n\n") ? (pre.endsWith("\n") ? "\n" : "\n\n") : "";
    set("content", `${pre}${glue}${block}\n\n${value.slice(at).replace(/^\n+/, "")}`);
    setTab("write");
  }
  function linePrefix(prefix: string) {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, value } = el;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    set("content", value.slice(0, lineStart) + prefix + value.slice(lineStart));
  }
  function addLink() {
    const url = prompt("Link URL (https://… for external, /slug for a post on this site)");
    if (url) wrap("[", `](${url})`, "link text");
  }
  function addButton() {
    const url = prompt("Button link URL");
    if (!url) return;
    const label = prompt("Button text", "Read more") || "Read more";
    insertBlock(`[button url="${url}" style="primary" align="center"]${label}[/button]`);
  }
  function addEmbed() {
    const url = prompt("YouTube or Vimeo URL");
    if (url) insertBlock(`[embed url="${url}"]`);
  }
  function addColumns() {
    const n = Number(prompt("How many columns? (2-4)", "2")) || 2;
    const cols = Array.from({ length: Math.min(4, Math.max(2, n)) }, (_, i) => `[col]\n### Column ${i + 1}\nWrite here.\n[/col]`).join("\n");
    insertBlock(`[columns]\n${cols}\n[/columns]`);
  }

  const addTag = (raw: string) => {
    const names = raw.split(",").map((t) => t.trim()).filter(Boolean);
    if (names.length) set("tags", [...new Set([...p.tags, ...names])]);
    setTagInput("");
  };

  const viewUrl = props.status === "published" ? `/${p.slug}` : `/preview/${p.slug}`;
  const statusLabel = { draft: "Draft", pending: "Pending Review", published: "Published", trash: "Trash" }[props.status] ?? "Draft";
  const wordCount = result.stats.words;

  return (
    <div>
      <div className="wp-heading">
        <h1>{props.id ? `Edit ${isPost ? "Post" : "Page"}` : `Add New ${isPost ? "Post" : "Page"}`}</h1>
        {props.id && (
          <Link href={isPost ? "/admin/posts/new" : "/admin/pages/new"} className="wp-btn wp-page-title-action">
            Add New {isPost ? "Post" : "Page"}
          </Link>
        )}
      </div>
      <hr className="wp-hr" />

      {autosave && (
        <div className="wp-notice wp-notice-warning">
          <p>
            There is an autosave of this post that is more recent than the version below.{" "}
            <button
              type="button"
              className="wp-link"
              onClick={() => {
                setP({ ...autosave.data, type: p.type });
                setCats(autosave.data.categoryIds ?? cats);
                setAutosave(null);
                setDirty(true);
              }}
            >
              Restore the autosave
            </button>{" "}
            ·{" "}
            <button
              type="button"
              className="wp-link"
              onClick={async () => {
                await discardAutosave(props.id!);
                setAutosave(null);
              }}
            >
              Dismiss
            </button>
          </p>
        </div>
      )}
      {notice && (
        <div className={`wp-notice wp-notice-${notice.type}`} role="status">
          <p>
            {notice.text}{" "}
            {notice.type === "success" && props.id && (
              <a href={viewUrl} target="_blank">
                {props.status === "published" ? `View ${isPost ? "post" : "page"}` : "Preview"}
              </a>
            )}
          </p>
          {notice.items && notice.items.length > 0 && (
            <ul className="mb-2 ml-5 list-disc">
              {notice.items.slice(0, 8).map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="wp-editor-grid">
        {/* ---------------- main column ---------------- */}
        <div className="min-w-0">
          <label className="sr-only" htmlFor="title">Title</label>
          <input
            id="title"
            type="text"
            className="wp-title-input"
            placeholder="Add title"
            value={p.title}
            onChange={(e) => {
              set("title", e.target.value);
              if (!slugTouched) set("slug", slugify(e.target.value));
            }}
          />
          <div className="mt-2 mb-4 flex flex-wrap items-center gap-1.5 text-[13px] text-[#646970]">
            <strong>Permalink:</strong>
            <span>{props.site.url.replace(/\/$/, "")}/</span>
            {editingSlug ? (
              <>
                <input type="text" value={p.slug} onChange={(e) => { set("slug", slugify(e.target.value) || e.target.value.toLowerCase()); setSlugTouched(true); }} className="!min-h-6 !text-[13px]" />
                <button type="button" className="wp-btn wp-btn-sm" onClick={() => setEditingSlug(false)}>OK</button>
              </>
            ) : (
              <>
                <span className="font-semibold text-[#1d2327]">{p.slug || "…"}</span>/
                <button type="button" className="wp-btn wp-btn-sm" onClick={() => setEditingSlug(true)}>Edit</button>
              </>
            )}
          </div>

          <div className="wp-postbox !mb-5">
            <div className="flex items-end justify-between bg-[#f0f0f1]">
              <div role="tablist" className="wp-tabs w-full !border-b-0 px-1 pt-1">
                <button type="button" role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")}>Write</button>
                <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")}>Preview</button>
              </div>
            </div>
            {tab === "write" && (
              <div className="wp-toolbar" role="toolbar" aria-label="Formatting">
                <button type="button" title="Bold" onClick={() => wrap("**")}><b>B</b></button>
                <button type="button" title="Italic" onClick={() => wrap("_")}><i>I</i></button>
                <button type="button" title="Heading 2" onClick={() => linePrefix("## ")}>H2</button>
                <button type="button" title="Heading 3" onClick={() => linePrefix("### ")}>H3</button>
                <button type="button" title="Bulleted list" onClick={() => linePrefix("- ")}>• List</button>
                <button type="button" title="Numbered list" onClick={() => linePrefix("1. ")}>1. List</button>
                <button type="button" title="Quote" onClick={() => linePrefix("> ")}>❝</button>
                <button type="button" title="Insert link" onClick={addLink}>Link</button>
                <span className="mx-1 w-px bg-[#dcdcde]" />
                <button type="button" title="Add image from Media Library" onClick={() => setModal("image")}>+ Image</button>
                <button type="button" title="Add a gallery" onClick={() => setModal("gallery")}>+ Gallery</button>
                <button type="button" title="Add columns" onClick={addColumns}>+ Columns</button>
                <button type="button" title="Add a button" onClick={addButton}>+ Button</button>
                <button type="button" title="Embed a YouTube or Vimeo video" onClick={addEmbed}>+ Video</button>
                <ProductInserter products={props.products} onInsert={(id) => insertBlock(`[product id="${id}"]`)} />
                <button type="button" title="Add an FAQ section" onClick={() => insertBlock(`## Frequently asked questions\n\n### ${p.focusKeyword ? `How do I make ${p.focusKeyword}?` : "Question?"}\n\nAnswer.\n\n### Second question?\n\nAnswer.`)}>+ FAQ</button>
              </div>
            )}
            {tab === "write" ? (
              <textarea
                ref={ta}
                aria-label="Content (Markdown)"
                value={p.content}
                onChange={(e) => set("content", e.target.value)}
                rows={26}
                className="!block w-full !rounded-none !border-0 font-mono !text-[14px] !shadow-none"
                placeholder="Start writing… Markdown is supported."
              />
            ) : (
              <div className="prose max-w-none p-5" dangerouslySetInnerHTML={{ __html: preview || "<p>Loading preview…</p>" }} />
            )}
            <div className="flex justify-between border-t border-[#dcdcde] bg-[#f6f7f7] px-3 py-1.5 text-[12px] text-[#646970]">
              <span>Word count: {wordCount}</span>
              <span>
                {lastAutosave ? `Draft autosaved at ${lastAutosave}. ` : ""}
                {props.id && (
                  <Link href={`/admin/posts/${props.id}/revisions`}>
                    {props.revisionCount} revision{props.revisionCount === 1 ? "" : "s"}
                  </Link>
                )}
              </span>
            </div>
          </div>

          <SeoPanel
            p={p}
            set={set}
            result={result}
            settings={props.seo}
            site={props.site}
            onPickOgImage={() => setModal("og")}
          />

          {isPost && (
            <div className="wp-postbox">
              <h2>Recipe details</h2>
              <div className="inside grid grid-cols-2 gap-3 md:grid-cols-4">
                <label className="flex flex-col gap-1">
                  Format
                  <select value={p.kind} onChange={(e) => set("kind", e.target.value as "recipe" | "article")}>
                    <option value="recipe">Recipe</option>
                    <option value="article">Article</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  Prep (minutes)
                  <input type="number" min={0} value={p.prepMinutes ?? ""} onChange={(e) => set("prepMinutes", e.target.value === "" ? null : Number(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1">
                  Cook (minutes)
                  <input type="number" min={0} value={p.cookMinutes ?? ""} onChange={(e) => set("cookMinutes", e.target.value === "" ? null : Number(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1">
                  Serves
                  <input type="text" value={p.servings ?? ""} onChange={(e) => set("servings", e.target.value)} />
                </label>
              </div>
            </div>
          )}

          <div className="wp-postbox">
            <h2>Excerpt</h2>
            <div className="inside">
              <label className="sr-only" htmlFor="excerpt">Excerpt</label>
              <textarea id="excerpt" rows={3} className="large-text" value={p.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
              <p className="description">Shown on post cards and used as the meta description when that is left blank.</p>
            </div>
          </div>
        </div>

        {/* ---------------- sidebar ---------------- */}
        <aside className="min-w-0">
          <div className="wp-postbox">
            <h2>Publish</h2>
            <div className="flex justify-between gap-2 p-2.5">
              <button type="button" className="wp-btn" disabled={pending} onClick={() => save("draft")}>
                {props.status === "published" ? "Switch to Draft" : "Save Draft"}
              </button>
              {props.id && (
                <a className="wp-btn" href={viewUrl} target="_blank">
                  Preview
                </a>
              )}
            </div>
            <div className="misc">
              <div>Status: <strong>{statusLabel}</strong></div>
              <div>
                SEO score: <span className={`seo-badge ${result.score >= props.seo.publishThreshold ? "good" : result.score >= 50 ? "ok" : "bad"}`}>{result.score} / 100</span>
              </div>
              <div>
                <label className="flex flex-wrap items-center gap-1.5">
                  Publish on:
                  <input
                    type="datetime-local"
                    value={p.publishedAt ? p.publishedAt.slice(0, 16) : ""}
                    onChange={(e) => set("publishedAt", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    className="!min-h-7 !text-[13px]"
                  />
                </label>
              </div>
              {props.id && (
                <div>
                  Revisions: <strong>{props.revisionCount}</strong> <Link href={`/admin/posts/${props.id}/revisions`}>Browse</Link>
                </div>
              )}
            </div>
            {gated && props.canPublish && (
              <p className="mx-2.5 mb-2 border-l-4 border-[#dba617] bg-[#fcf9e8] px-2 py-1.5 text-[12px]">
                Publishing is locked until the SEO score reaches {props.seo.publishThreshold}. See the SEO checklist below.
              </p>
            )}
            <div className="major">
              {props.id ? (
                <button
                  type="button"
                  className="wp-link-delete"
                  onClick={() => {
                    if (confirm("Move this item to the Trash?")) start(() => trashPost(props.id!));
                  }}
                >
                  Move to Trash
                </button>
              ) : (
                <span />
              )}
              {props.canPublish ? (
                <button
                  type="button"
                  className="wp-btn wp-btn-primary wp-btn-lg"
                  disabled={pending || gated}
                  aria-disabled={gated}
                  title={gated ? `SEO score ${result.score}/${props.seo.publishThreshold}` : undefined}
                  onClick={() => save("publish")}
                >
                  {pending ? "Saving…" : props.status === "published" ? "Update" : "Publish"}
                </button>
              ) : (
                <button type="button" className="wp-btn wp-btn-primary wp-btn-lg" disabled={pending} onClick={() => save("pending")}>
                  Submit for Review
                </button>
              )}
            </div>
          </div>

          <div className="wp-postbox">
            <h2>Table of contents</h2>
            <div className="inside">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={p.showToc} onChange={(e) => set("showToc", e.target.checked)} />
                Show a table of contents on this {isPost ? "post" : "page"}
              </label>
              <p className="description">Built automatically from the H2 and H3 headings.</p>
            </div>
          </div>

          {isPost && (
            <div className="wp-postbox">
              <h2>Categories</h2>
              <div className="inside">
                <div className="wp-checklist">
                  {props.categories.map((c) => (
                    <label key={c.id} style={{ paddingLeft: c.depth * 14 }}>
                      <input
                        type="checkbox"
                        checked={cats.includes(c.id)}
                        onChange={(e) => {
                          setCats((cur) => (e.target.checked ? [...cur, c.id] : cur.filter((x) => x !== c.id)));
                          setDirty(true);
                        }}
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
                <Link href="/admin/categories" className="mt-2 inline-block">+ Add New Category</Link>
              </div>
            </div>
          )}

          {isPost && (
            <div className="wp-postbox">
              <h2>Tags</h2>
              <div className="inside">
                <div className="flex gap-1">
                  <input
                    type="text"
                    list="all-tags"
                    value={tagInput}
                    aria-label="Add new tag"
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag(tagInput);
                      }
                    }}
                    className="min-w-0 flex-1"
                  />
                  <button type="button" className="wp-btn" onClick={() => addTag(tagInput)}>Add</button>
                  <datalist id="all-tags">
                    {props.allTags.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <p className="description">Separate tags with commas</p>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {p.tags.map((t) => (
                    <span key={t} className="wp-chip">
                      <button type="button" aria-label={`Remove ${t}`} onClick={() => set("tags", p.tags.filter((x) => x !== t))}>
                        ⊗
                      </button>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="wp-postbox">
            <h2>Featured image</h2>
            <div className="inside">
              {p.image ? (
                <>
                  <button type="button" onClick={() => setModal("featured")} className="block w-full" title="Replace image">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.image} alt={p.imageAlt ?? ""} className="w-full" />
                  </button>
                  <label className="mt-2 flex flex-col gap-1">
                    Alt text
                    <input type="text" value={p.imageAlt ?? ""} onChange={(e) => set("imageAlt", e.target.value)} />
                  </label>
                  <p className="description">Describe the image. Include the focus keyword where it fits naturally.</p>
                  <button type="button" className="wp-link-delete mt-2" onClick={() => set("image", "")}>Remove featured image</button>
                </>
              ) : (
                <button type="button" className="wp-link" onClick={() => setModal("featured")}>Set featured image</button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {modal && (
        <MediaPicker
          title={modal === "gallery" ? "Create gallery" : modal === "featured" ? "Featured image" : modal === "og" ? "Social image" : "Add media"}
          button={modal === "gallery" ? "Insert gallery" : modal === "featured" ? "Set featured image" : modal === "og" ? "Use image" : "Insert into post"}
          multiple={modal === "gallery"}
          onClose={() => setModal(null)}
          onSelect={(items: MediaItem[]) => {
            const m = items[0];
            if (modal === "featured") {
              set("image", m.url);
              if (!p.imageAlt) set("imageAlt", m.alt || p.title);
            } else if (modal === "og") set("ogImage", m.url);
            else if (modal === "gallery") insertBlock(`[gallery ids="${items.map((i) => i.id).join(",")}" columns="${Math.min(4, items.length)}"]`);
            else insertBlock(`![${m.alt || p.focusKeyword || ""}](${m.url})`);
            setModal(null);
          }}
        />
      )}
    </div>
  );
}

function ProductInserter({ products, onInsert }: { products: { id: number; name: string }[]; onInsert: (id: number) => void }) {
  return (
    <select
      aria-label="Insert affiliate product"
      className="!min-h-7 !text-[13px]"
      value=""
      onChange={(e) => {
        if (e.target.value === "new") window.open("/admin/products/new", "_blank");
        else if (e.target.value) onInsert(Number(e.target.value));
      }}
    >
      <option value="">+ Product…</option>
      {products.map((pr) => (
        <option key={pr.id} value={pr.id}>
          {pr.name}
        </option>
      ))}
      <option value="new">Create a new product…</option>
    </select>
  );
}
