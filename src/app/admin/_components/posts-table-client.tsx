"use client";

import { useState } from "react";

export function CheckAll() {
  return (
    <input
      type="checkbox"
      aria-label="Select all"
      onChange={(e) => {
        const form = e.currentTarget.form;
        form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked));
      }}
    />
  );
}

export function BulkBar({ isTrash, type, categories }: { isTrash: boolean; type: "post" | "page"; categories: { id: number; name: string; depth: number }[] }) {
  const [action, setAction] = useState("");
  return (
    <>
      <label className="sr-only" htmlFor="bulk-action">Select bulk action</label>
      <select id="bulk-action" name="action" value={action} onChange={(e) => setAction(e.target.value)}>
        <option value="">Bulk actions</option>
        {isTrash ? (
          <>
            <option value="restore">Restore</option>
            <option value="delete">Delete permanently</option>
          </>
        ) : (
          <>
            {type === "post" && <option value="edit">Edit</option>}
            <option value="publish">Publish (if SEO score passes)</option>
            <option value="draft">Switch to draft</option>
            <option value="rescore">Recalculate SEO score</option>
            <option value="trash">Move to Trash</option>
          </>
        )}
      </select>
      <button className="wp-btn">Apply</button>
      {action === "edit" && (
        <div className="basis-full rounded-sm border border-[#c3c4c7] bg-white p-3">
          <p className="mb-2 font-semibold text-[#1d2327]">Bulk Edit (applies to the checked posts)</p>
          <div className="flex flex-wrap gap-6">
            <fieldset>
              <legend className="mb-1 text-[13px] font-semibold">Categories</legend>
              <div className="wp-checklist w-64">
                {categories.map((c) => (
                  <label key={c.id} style={{ paddingLeft: c.depth * 14 }}>
                    <input type="checkbox" name="bulk_categories" value={c.id} /> {c.name}
                  </label>
                ))}
              </div>
              <label className="mt-1 flex items-center gap-1.5 text-[13px]">
                <input type="checkbox" name="bulk_remove_categories" /> Remove the checked categories instead of adding
              </label>
            </fieldset>
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-[13px] font-semibold">
                Add tags (comma separated)
                <input type="text" name="bulk_tags" className="regular-text" />
              </label>
              <label className="flex flex-col gap-1 text-[13px] font-semibold">
                Post format
                <select name="bulk_kind" defaultValue="">
                  <option value="">— No change —</option>
                  <option value="recipe">Recipe</option>
                  <option value="article">Article</option>
                </select>
              </label>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button className="wp-btn wp-btn-primary">Update</button>
            <button type="button" className="wp-btn" onClick={() => setAction("")}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}
