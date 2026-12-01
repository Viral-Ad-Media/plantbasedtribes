"use client";

import { useState } from "react";
import type { MenuItem, Menus } from "@/lib/settings";
import { saveMenus } from "../settings/actions";

type Source = { group: string; items: MenuItem[] };

export function MenuEditor({ initial, sources }: { initial: Menus; sources: Source[] }) {
  const [menus, setMenus] = useState<Menus>(initial);
  const [which, setWhich] = useState<keyof Menus>("header");
  const [custom, setCustom] = useState({ label: "", href: "" });
  const items = menus[which];
  const update = (next: MenuItem[]) => setMenus((m) => ({ ...m, [which]: next }));
  const move = (i: number, d: number) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    next.splice(Math.max(0, Math.min(next.length, i + d)), 0, x);
    update(next);
  };

  return (
    <form action={saveMenus}>
      <input type="hidden" name="menus" value={JSON.stringify(menus)} />
      <div className="mb-4 flex flex-wrap items-center gap-2 border border-[#c3c4c7] bg-white px-3 py-2">
        <label htmlFor="which">Select a menu to edit:</label>
        <select id="which" value={which} onChange={(e) => setWhich(e.target.value as keyof Menus)}>
          <option value="header">Main menu (header)</option>
          <option value="footer">Footer menu</option>
        </select>
      </div>
      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div>
          <h2 className="mb-2 text-[14px] font-semibold">Add menu items</h2>
          {sources.map((s) => (
            <details key={s.group} className="wp-postbox !mb-2" open={s.group === "Site pages"}>
              <summary className="cursor-pointer px-3 py-2 font-semibold">{s.group}</summary>
              <div className="max-h-56 space-y-1 overflow-y-auto px-3 pb-3">
                {s.items.map((it) => (
                  <div key={it.href} className="flex items-center justify-between gap-2">
                    <span className="truncate">{it.label}</span>
                    <button type="button" className="wp-btn wp-btn-sm" onClick={() => update([...items, it])}>Add</button>
                  </div>
                ))}
                {!s.items.length && <p className="description">None yet.</p>}
              </div>
            </details>
          ))}
          <details className="wp-postbox !mb-2" open>
            <summary className="cursor-pointer px-3 py-2 font-semibold">Custom Links</summary>
            <div className="space-y-2 px-3 pb-3">
              <label className="flex flex-col gap-1">URL<input type="text" value={custom.href} placeholder="https:// or /path" onChange={(e) => setCustom({ ...custom, href: e.target.value })} /></label>
              <label className="flex flex-col gap-1">Link Text<input type="text" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} /></label>
              <button type="button" className="wp-btn" disabled={!custom.label || !custom.href} onClick={() => { update([...items, { ...custom, newTab: /^https?:/.test(custom.href) }]); setCustom({ label: "", href: "" }); }}>
                Add to Menu
              </button>
            </div>
          </details>
        </div>
        <div className="wp-postbox">
          <h2>Menu structure: {which === "header" ? "Main menu" : "Footer menu"}</h2>
          <div className="inside space-y-2">
            {items.map((it, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 border border-[#dcdcde] bg-[#f6f7f7] px-3 py-2">
                <input type="text" aria-label="Navigation label" value={it.label} onChange={(e) => update(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} className="w-44" />
                <input type="text" aria-label="URL" value={it.href} onChange={(e) => update(items.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))} className="min-w-0 flex-1" />
                <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" checked={!!it.newTab} onChange={(e) => update(items.map((x, j) => (j === i ? { ...x, newTab: e.target.checked } : x)))} /> New tab</label>
                <button type="button" className="wp-btn wp-btn-sm" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button type="button" className="wp-btn wp-btn-sm" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1}>↓</button>
                <button type="button" className="wp-link-delete" onClick={() => update(items.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            {!items.length && <p className="description">Add menu items from the column on the left.</p>}
          </div>
          <div className="major"><span /><button className="wp-btn wp-btn-primary">Save Menu</button></div>
        </div>
      </div>
    </form>
  );
}
