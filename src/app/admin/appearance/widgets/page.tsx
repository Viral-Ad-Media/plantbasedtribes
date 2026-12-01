import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getWidgets } from "@/lib/settings";
import { saveWidgets } from "../../settings/actions";
import { Heading, Notice } from "../../_components/ui";

export const metadata = { title: "Widgets" };

export default async function Widgets({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!(await requireAdmin())) redirect("/admin");
  const w = await getWidgets();
  const { message } = await searchParams;
  return (
    <div>
      <Heading title="Widgets" />
      {message && <Notice>{message}</Notice>}
      <form action={saveWidgets} className="grid gap-5 lg:grid-cols-2">
        <div className="wp-postbox">
          <h2>Announcement bar (top of every page)</h2>
          <div className="inside space-y-3">
            <label className="flex flex-col gap-1">Text<input type="text" name="announcement" defaultValue={w.announcement} placeholder="Leave blank to hide" /></label>
            <label className="flex flex-col gap-1">Link (optional)<input type="text" name="announcementLink" defaultValue={w.announcementLink} placeholder="/plant-based-diet-guide-for-beginners" /></label>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Post disclosure (above every post)</h2>
          <div className="inside space-y-3">
            <label className="flex flex-col gap-1">
              Text
              <textarea name="postDisclosure" rows={3} defaultValue={w.postDisclosure} placeholder="This post may contain affiliate links. We earn a small commission at no extra cost to you." />
            </label>
            <p className="description">Recommended when posts contain affiliate products. Leave blank to hide.</p>
          </div>
        </div>
        <div className="wp-postbox">
          <h2>Footer: about</h2>
          <div className="inside"><label className="flex flex-col gap-1">Tagline<input type="text" name="footerTagline" defaultValue={w.footerTagline} /></label></div>
        </div>
        <div className="wp-postbox">
          <h2>Footer: note</h2>
          <div className="inside"><label className="flex flex-col gap-1">Text<textarea name="footerNote" rows={3} defaultValue={w.footerNote} /></label></div>
        </div>
        <p><button className="wp-btn wp-btn-primary">Save Widgets</button></p>
      </form>
    </div>
  );
}
