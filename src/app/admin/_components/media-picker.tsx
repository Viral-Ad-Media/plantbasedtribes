"use client";

import { useEffect, useState } from "react";
import { listMedia, type MediaItem } from "../media/actions";
import { uploadFile } from "./upload";

export function MediaPicker({
  title = "Select or Upload Media",
  multiple = false,
  button = "Select",
  onClose,
  onSelect,
}: {
  title?: string;
  multiple?: boolean;
  button?: string;
  onClose: () => void;
  onSelect: (items: MediaItem[]) => void;
}) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<MediaItem[]>([]);
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listMedia(q).then((r) => live && setItems(r));
    return () => {
      live = false;
    };
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const added: MediaItem[] = [];
    for (const f of Array.from(files)) {
      const res = await uploadFile(f);
      if (res.ok) added.push(res.item);
      else setError(res.error);
    }
    setBusy(false);
    setItems((cur) => [...added, ...(cur ?? [])]);
    setSelected(multiple ? [...selected, ...added] : added.slice(0, 1));
    setTab("library");
  }

  const toggle = (m: MediaItem) =>
    setSelected((cur) => (cur.some((c) => c.id === m.id) ? cur.filter((c) => c.id !== m.id) : multiple ? [...cur, m] : [m]));
  const one = selected.at(-1);

  return (
    <div className="wp-modal-backdrop" onClick={onClose}>
      <div className="wp-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header>
          <h1>{title}</h1>
          <button type="button" className="text-2xl text-[#646970]" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div role="tablist" className="wp-tabs px-4 pt-2">
          <button type="button" role="tab" aria-selected={tab === "upload"} onClick={() => setTab("upload")}>Upload files</button>
          <button type="button" role="tab" aria-selected={tab === "library"} onClick={() => setTab("library")}>Media Library</button>
        </div>
        <div className="body">
          {error && <div className="wp-notice wp-notice-error"><p>{error}</p></div>}
          {tab === "upload" ? (
            <label className="mt-6 flex h-[70%] flex-col items-center justify-center gap-3 border-4 border-dashed border-[#c3c4c7] text-center">
              <span className="text-xl text-[#1d2327]">{busy ? "Uploading…" : "Drop files to upload"}</span>
              <span>or</span>
              <span className="wp-btn wp-btn-lg">Select Files</span>
              <input type="file" multiple accept="image/*,application/pdf" className="sr-only" onChange={(e) => onFiles(e.target.files)} />
              <span className="description">Large photos are resized automatically before upload.</span>
            </label>
          ) : (
            <div className="flex gap-4">
              <div className="min-w-0 flex-1">
                <input type="search" placeholder="Search media items…" className="mt-3" value={q} onChange={(e) => setQ(e.target.value)} />
                {!items ? (
                  <p className="mt-6">Loading…</p>
                ) : (
                  <div className="wp-media-grid">
                    {items.filter((m) => m.mime.startsWith("image/")).map((m) => (
                      <button type="button" key={m.id} className={selected.some((s) => s.id === m.id) ? "selected" : ""} onClick={() => toggle(m)} title={m.filename}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={m.url} alt={m.alt} loading="lazy" />
                        {!m.alt && <span className="missing-alt">No alt</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {one && (
                <aside className="hidden w-64 shrink-0 border-l border-[#dcdcde] bg-[#f6f7f7] p-3 md:block">
                  <h2 className="text-[12px] font-semibold uppercase text-[#646970]">Attachment details</h2>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={one.url} alt="" className="mt-2 max-h-40 w-full object-contain" />
                  <p className="mt-2 break-all font-semibold">{one.filename}</p>
                  {one.width && <p className="text-[#646970]">{one.width} by {one.height} pixels</p>}
                  <p className="mt-2 text-[#646970]">Alt text: {one.alt || <em>none</em>}</p>
                  <a href={`/admin/media/${one.id}`} target="_blank" className="mt-1 inline-block">Edit details</a>
                </aside>
              )}
            </div>
          )}
        </div>
        <footer>
          <span className="mr-auto self-center text-[#646970]">{selected.length ? `${selected.length} selected` : ""}</span>
          <button type="button" className="wp-btn wp-btn-primary" disabled={!selected.length} onClick={() => onSelect(selected)}>
            {button}
          </button>
        </footer>
      </div>
    </div>
  );
}
