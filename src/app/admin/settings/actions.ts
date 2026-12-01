"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getGeneralSettings, saveOption, type MenuItem } from "@/lib/settings";

export async function saveGeneral(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin");
  const cur = await getGeneralSettings();
  await saveOption("general", {
    ...cur,
    siteTitle: String(form.get("siteTitle") || cur.siteTitle).trim().slice(0, 100),
    tagline: String(form.get("tagline") ?? "").trim().slice(0, 200),
  });
  revalidatePath("/", "layout");
  redirect("/admin/settings?message=Settings+saved.");
}

export async function saveReading(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin");
  const cur = await getGeneralSettings();
  await saveOption("general", {
    ...cur,
    postsPerPage: Math.min(200, Math.max(5, Number(form.get("postsPerPage")) || 20)),
    discourageSearch: form.get("discourageSearch") === "on",
  });
  revalidatePath("/", "layout");
  redirect("/admin/settings/reading?message=Settings+saved.");
}

function cleanItems(raw: unknown): MenuItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((i) => ({ label: String(i?.label ?? "").trim().slice(0, 60), href: String(i?.href ?? "").trim().slice(0, 500), newTab: !!i?.newTab }))
    .filter((i) => i.label && (i.href.startsWith("/") || /^https?:\/\//.test(i.href) || i.href.startsWith("mailto:")))
    .slice(0, 30);
}

export async function saveMenus(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin");
  const data = JSON.parse(String(form.get("menus") || "{}"));
  await saveOption("menus", { header: cleanItems(data.header), footer: cleanItems(data.footer) });
  revalidatePath("/", "layout");
  redirect("/admin/appearance?message=Menus+saved.");
}

export async function saveWidgets(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin");
  const s = (k: string, max = 500) => String(form.get(k) ?? "").trim().slice(0, max);
  await saveOption("widgets", {
    footerTagline: s("footerTagline", 200),
    footerNote: s("footerNote", 1000),
    postDisclosure: s("postDisclosure", 1000),
    announcement: s("announcement", 200),
    announcementLink: s("announcementLink", 500),
  });
  revalidatePath("/", "layout");
  redirect("/admin/appearance/widgets?message=Widgets+saved.");
}
