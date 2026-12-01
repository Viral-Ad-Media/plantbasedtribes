import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getGeneralSettings } from "@/lib/settings";
import { SITE } from "@/lib/site";
import { saveGeneral } from "./actions";
import { Heading, Notice } from "../_components/ui";

export const metadata = { title: "General Settings" };

export default async function General({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!(await requireAdmin())) redirect("/admin");
  const g = await getGeneralSettings();
  const { message } = await searchParams;
  return (
    <div>
      <Heading title="General Settings" />
      {message && <Notice>{message}</Notice>}
      <form action={saveGeneral}>
        <table className="wp-form-table"><tbody>
          <tr><th><label htmlFor="siteTitle">Site Title</label></th><td><input id="siteTitle" name="siteTitle" type="text" defaultValue={g.siteTitle} className="regular-text" /></td></tr>
          <tr><th><label htmlFor="tagline">Tagline</label></th><td><input id="tagline" name="tagline" type="text" defaultValue={g.tagline} className="regular-text" /><p className="description">In a few words, explain what this site is about. Used in the home page title.</p></td></tr>
          <tr><th>Site Address (URL)</th><td><input type="url" readOnly value={SITE.url} className="regular-text" /><p className="description">Set with the NEXT_PUBLIC_SITE_URL environment variable.</p></td></tr>
        </tbody></table>
        <p className="mt-4"><button className="wp-btn wp-btn-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
