import { getSeoSettings } from "@/lib/settings";
import { saveSeoSettings } from "../actions";
import { Heading, Notice } from "../../_components/ui";

export const metadata = { title: "Titles & Scoring" };

export default async function SeoSettingsPage({ searchParams }: { searchParams: Promise<{ message?: string; error?: string }> }) {
  const s = await getSeoSettings();
  const { message, error } = await searchParams;
  const row = (name: keyof typeof s, label: string, help: string, step = "1") => (
    <tr>
      <th><label htmlFor={name}>{label}</label></th>
      <td>
        <input id={name} name={name} type="number" step={step} defaultValue={String(s[name])} className="w-28" />
        <p className="description">{help}</p>
      </td>
    </tr>
  );
  return (
    <div>
      <Heading title="Titles & Scoring" />
      {message && <Notice>{message}</Notice>}
      {error && <Notice type="error">{error}</Notice>}
      <form action={saveSeoSettings}>
        <h2 className="wp-section">Publishing gate</h2>
        <table className="wp-form-table"><tbody>
          {row("publishThreshold", "Minimum SEO score to publish", "Posts below this score can be saved as drafts but not published or updated while live. Pages are not gated.")}
        </tbody></table>
        <h2 className="wp-section">Content rules</h2>
        <table className="wp-form-table"><tbody>
          {row("minWords", "Words for full content-length marks", "Recipes and guides earn partial marks below this.")}
          {row("densityMin", "Keyword density, minimum %", "Your n8n pipeline targets 1.7%. 1% is a safer floor for recipes.", "0.1")}
          {row("densityMax", "Keyword density, maximum %", "Above this the post is treated as keyword stuffing (pipeline hard max: 2.2%).", "0.1")}
        </tbody></table>
        <h2 className="wp-section">Titles & meta</h2>
        <table className="wp-form-table"><tbody>
          {row("titleMin", "SEO title, minimum characters", "")}
          {row("titleMax", "SEO title, maximum characters", "Google cuts titles at about 60 characters.")}
          {row("descriptionMin", "Meta description, minimum characters", "")}
          {row("descriptionMax", "Meta description, maximum characters", "Google cuts descriptions at about 160 characters.")}
          <tr>
            <th><label htmlFor="titleTemplate">Default SEO title</label></th>
            <td>
              <input id="titleTemplate" name="titleTemplate" type="text" defaultValue={s.titleTemplate} className="regular-text" />
              <p className="description">Used when a post has no SEO title. Variables: %title%, %sitename%, %sep%.</p>
            </td>
          </tr>
        </tbody></table>
        <p className="mt-4"><button className="wp-btn wp-btn-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
