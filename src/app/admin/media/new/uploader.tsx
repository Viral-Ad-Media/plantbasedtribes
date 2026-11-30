"use client";

import Link from "next/link";
import { useState } from "react";
import { uploadFile } from "../../_components/upload";

type Row = { name: string; state: "uploading" | "done" | "error"; id?: number; url?: string; error?: string };

export function Uploader() {
  const [rows, setRows] = useState<Row[]>([]);
  const [over, setOver] = useState(false);

  async function handle(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      setRows((r) => [{ name: f.name, state: "uploading" }, ...r]);
      const res = await uploadFile(f);
      setRows((r) => r.map((x) => (x.name === f.name && x.state === "uploading" ? (res.ok ? { name: f.name, state: "done", id: res.item.id, url: res.item.url } : { name: f.name, state: "error", error: res.error }) : x)));
    }
  }

  return (
    <div>
      <label
        className={`flex min-h-64 flex-col items-center justify-center gap-3 border-4 border-dashed bg-white text-center ${over ? "border-[#2271b1]" : "border-[#c3c4c7]"}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
      >
        <span className="text-[20px] text-[#1d2327]">Drop files to upload</span>
        <span>or</span>
        <span className="wp-btn wp-btn-lg">Select Files</span>
        <input type="file" multiple accept="image/*,application/pdf" className="sr-only" onChange={(e) => handle(e.target.files)} />
      </label>
      <ul className="mt-4 space-y-1">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center gap-3 border border-[#dcdcde] bg-white px-3 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.url && <img src={r.url} alt="" className="size-10 object-cover" />}
            <span className="flex-1">{r.name}</span>
            {r.state === "uploading" && <span>Uploading…</span>}
            {r.state === "error" && <span className="text-[#d63638]">{r.error}</span>}
            {r.state === "done" && <Link href={`/admin/media/${r.id}`}>Edit (add alt text)</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
}
