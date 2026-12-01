"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { replaceMediaImage } from "../actions";

type Crop = { x: number; y: number; w: number; h: number };
const RATIOS: [string, number | null][] = [["Free", null], ["1:1", 1], ["4:3", 4 / 3], ["3:2", 3 / 2], ["16:9", 16 / 9], ["16:10", 1.6]];

/** Crop, rotate, flip and scale, all in the browser, then save over the file (or as a copy). */
export function ImageEditor({ id, url, stored }: { id: number; url: string; stored: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [ratio, setRatio] = useState<number | null>(null);
  const [scale, setScale] = useState(100);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.src = url;
  }, [open, url]);

  // Rotated/flipped source as a canvas.
  function transformed() {
    if (!img) return null;
    const r = ((rotate % 360) + 360) % 360;
    const c = document.createElement("canvas");
    c.width = r % 180 ? img.naturalHeight : img.naturalWidth;
    c.height = r % 180 ? img.naturalWidth : img.naturalHeight;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((r * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    return c;
  }

  useEffect(() => {
    const src = transformed();
    const cv = canvas.current;
    if (!src || !cv) return;
    const maxW = Math.min(760, cv.parentElement!.clientWidth);
    const k = Math.min(1, maxW / src.width);
    cv.width = Math.round(src.width * k);
    cv.height = Math.round(src.height * k);
    const ctx = cv.getContext("2d")!;
    ctx.drawImage(src, 0, 0, cv.width, cv.height);
    if (crop) {
      ctx.fillStyle = "rgba(0,0,0,.5)";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(src, crop.x / k, crop.y / k, crop.w / k, crop.h / k, crop.x, crop.y, crop.w, crop.h);
      ctx.strokeStyle = "#fff";
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(crop.x + 0.5, crop.y + 0.5, crop.w, crop.h);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, rotate, flipH, flipV, crop]);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) };
  };

  async function save() {
    const src = transformed();
    const cv = canvas.current;
    if (!src || !cv) return;
    const k = src.width / cv.width;
    const c = crop && crop.w > 4 && crop.h > 4 ? { x: crop.x * k, y: crop.y * k, w: crop.w * k, h: crop.h * k } : { x: 0, y: 0, w: src.width, h: src.height };
    const out = document.createElement("canvas");
    out.width = Math.round((c.w * scale) / 100);
    out.height = Math.round((c.h * scale) / 100);
    out.getContext("2d")!.drawImage(src, c.x, c.y, c.w, c.h, 0, 0, out.width, out.height);
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/jpeg", 0.9));
    if (!blob) return;
    setBusy(true);
    const fd = new FormData();
    fd.set("file", new File([blob], "edited.jpg", { type: "image/jpeg" }));
    fd.set("width", String(out.width));
    fd.set("height", String(out.height));
    const res = await replaceMediaImage(id, fd);
    setBusy(false);
    if (!res.ok) return setMsg(res.error ?? "Could not save.");
    if (res.id !== id) router.push(`/admin/media/${res.id}?message=Saved+the+edited+image+as+a+new+copy.`);
    else {
      setOpen(false);
      router.refresh();
      setMsg("Image saved.");
    }
  }

  if (!open)
    return (
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${url}${stored ? `?v=${Date.now()}` : ""}`} alt="" className="max-h-[480px] max-w-full border border-[#dcdcde] bg-white" />
        <button type="button" className="wp-btn mt-2" onClick={() => setOpen(true)}>Edit Image</button>
        {msg && <span className="ml-3 text-[#00a32a]">{msg}</span>}
      </div>
    );

  return (
    <div className="border border-[#c3c4c7] bg-white p-3">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <button type="button" className="wp-btn wp-btn-sm" onClick={() => { setRotate((r) => r - 90); setCrop(null); }}>⟲ Rotate left</button>
        <button type="button" className="wp-btn wp-btn-sm" onClick={() => { setRotate((r) => r + 90); setCrop(null); }}>⟳ Rotate right</button>
        <button type="button" className="wp-btn wp-btn-sm" onClick={() => setFlipH((v) => !v)}>⇋ Flip horizontal</button>
        <button type="button" className="wp-btn wp-btn-sm" onClick={() => setFlipV((v) => !v)}>⇵ Flip vertical</button>
        <label className="ml-2 flex items-center gap-1">
          Crop ratio
          <select value={ratio ?? ""} onChange={(e) => setRatio(e.target.value ? Number(e.target.value) : null)} className="!min-h-6 !text-[12px]">
            {RATIOS.map(([l, v]) => <option key={l} value={v ?? ""}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1">
          Scale
          <input type="number" min={10} max={100} value={scale} onChange={(e) => setScale(Math.min(100, Math.max(10, Number(e.target.value) || 100)))} className="!min-h-6 w-16 !text-[12px]" />%
        </label>
      </div>
      <p className="description mb-2">Drag on the image to select the area to keep.</p>
      <canvas
        ref={canvas}
        className="max-w-full cursor-crosshair touch-none"
        onPointerDown={(e) => { drag.current = pos(e); setCrop(null); (e.target as Element).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const p = pos(e);
          let w = Math.abs(p.x - drag.current.x);
          let h = Math.abs(p.y - drag.current.y);
          if (ratio) h = w / ratio;
          if (ratio && drag.current.y + (p.y < drag.current.y ? -h : h) < 0) { h = drag.current.y; w = h * ratio; }
          setCrop({ x: p.x < drag.current.x ? drag.current.x - w : drag.current.x, y: p.y < drag.current.y ? drag.current.y - h : drag.current.y, w, h });
        }}
        onPointerUp={() => (drag.current = null)}
      />
      {msg && <p className="text-[#d63638]">{msg}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" className="wp-btn wp-btn-primary" disabled={busy} onClick={save}>{busy ? "Saving…" : stored ? "Save" : "Save as copy"}</button>
        <button type="button" className="wp-btn" onClick={() => { setOpen(false); setCrop(null); setRotate(0); setFlipH(false); setFlipV(false); }}>Cancel</button>
        {crop && <button type="button" className="wp-link" onClick={() => setCrop(null)}>Clear selection</button>}
      </div>
    </div>
  );
}
