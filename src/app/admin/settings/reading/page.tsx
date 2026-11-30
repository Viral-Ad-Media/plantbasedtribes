import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getGeneralSettings } from "@/lib/settings";
import { saveReading } from "../actions";
import { Heading, Notice } from "../../_components/ui";

export const metadata = { title: "Reading Settings" };

export default async function Reading({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!(await requireAdmin())) redirect("/admin");
  const g = await getGeneralSettings();
  const { message } = await searchParams;
  return (
    <div>
      <Heading title="Reading Settings" />
      {message && <Notice>{message}</Notice>}
      <form action={saveReading}>
        <table className="wp-form-table"><tbody>
          <tr><th><label htmlFor="ppp">Dashboard lists show at most</label></th><td><input id="ppp" name="postsPerPage" type="number" min={5} max={200} defaultValue={g.postsPerPage} className="w-20" /> items</td></tr>
          <tr>
            <th>Search engine visibility</th>
            <td>
              <label className="flex items-center gap-2"><input type="checkbox" name="discourageSearch" defaultChecked={g.discourageSearch} /> Discourage search engines from indexing this site</label>
              <p className="description">Blocks all crawlers in robots.txt and adds noindex. Use this only on a staging copy.</p>
            </td>
          </tr>
        </tbody></table>
        <p className="mt-4"><button className="wp-btn wp-btn-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
