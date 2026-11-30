import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { importContent } from "./actions";
import { Heading, Notice } from "../_components/ui";

export const metadata = { title: "Import & Export" };

export default async function Tools({ searchParams }: { searchParams: Promise<{ message?: string; error?: string }> }) {
  if (!(await requireAdmin())) redirect("/admin");
  const { message, error } = await searchParams;
  return (
    <div>
      <Heading title="Import & Export" />
      {message && <Notice>{message}</Notice>}
      {error && <Notice type="error">{error}</Notice>}
      <div className="wp-dash">
        <div className="wp-postbox">
          <h2>Export</h2>
          <div className="inside space-y-3">
            <p>Download a JSON file with all posts, pages, categories, tags, SEO fields, affiliate products, redirects, menus, widgets and settings.</p>
            <p className="description">User accounts and uploaded image files are not included. Keep a copy before big changes.</p>
            {/* A plain link: this is a file download from a route handler, not a page. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/admin/tools/export" className="wp-btn wp-btn-primary">Download Export File</a>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Import</h2>
          <form action={importContent} className="inside space-y-3">
            <p>Upload an export from this site (.json) or a WordPress export (.xml, from Tools → Export in WordPress). Rank Math focus keywords, titles and descriptions come across too.</p>
            <input type="file" name="file" accept=".json,.xml,application/json,text/xml" required />
            <label className="flex items-center gap-2"><input type="checkbox" name="overwrite" /> Overwrite posts that already exist (matched by slug) and settings</label>
            <button className="wp-btn wp-btn-primary">Upload file and import</button>
            <p className="description">Imported posts keep their status, but every post is re-scored. Fix any below the SEO threshold before they can be updated while live.</p>
          </form>
        </div>
      </div>
    </div>
  );
}
