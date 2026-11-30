"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { DEFAULT_SEO_SETTINGS } from "@/lib/seo/analyze";
import { refreshScores } from "@/lib/seo/server";
import { saveOption } from "@/lib/settings";
import { clearRedirectCache } from "@/lib/redirects";

export async function rescoreAll() {
  if (!(await requireStaff())) return;
  const n = await refreshScores();
  revalidatePath("/admin", "layout");
  redirect(`/admin/seo?message=${encodeURIComponent(`Recalculated ${n} SEO scores.`)}`);
}

export async function saveSeoSettings(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin/seo/settings?error=Only+administrators+can+change+these+settings.");
  const num = (k: keyof typeof DEFAULT_SEO_SETTINGS, min: number, max: number) => {
    const v = Number(form.get(k));
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : DEFAULT_SEO_SETTINGS[k];
  };
  const value = {
    publishThreshold: num("publishThreshold", 0, 100),
    minWords: num("minWords", 100, 10000),
    densityMin: num("densityMin", 0, 10),
    densityMax: num("densityMax", 0.1, 10),
    titleMin: num("titleMin", 1, 200),
    titleMax: num("titleMax", 10, 200),
    descriptionMin: num("descriptionMin", 1, 400),
    descriptionMax: num("descriptionMax", 50, 400),
    titleTemplate: String(form.get("titleTemplate") || DEFAULT_SEO_SETTINGS.titleTemplate).slice(0, 120),
  };
  await saveOption("seo", value);
  await refreshScores();
  revalidatePath("/", "layout");
  redirect("/admin/seo/settings?message=Settings+saved+and+all+scores+recalculated.");
}

/* ------------------------------ redirects ------------------------------ */

function normalizeSource(s: string) {
  let v = s.trim();
  try {
    if (/^https?:\/\//.test(v)) v = new URL(v).pathname;
  } catch {}
  if (!v.startsWith("/")) v = `/${v}`;
  return v.length > 1 ? v.replace(/\/+$/, "") : v;
}

export async function saveRedirect(id: number | null, form: FormData) {
  if (!(await requireStaff())) return;
  const source = normalizeSource(String(form.get("source") || ""));
  const destination = String(form.get("destination") || "").trim();
  const code = [301, 302, 307, 308, 410].includes(Number(form.get("code"))) ? Number(form.get("code")) : 301;
  if (source === "/" || source.startsWith("/admin") || source.startsWith("/api") || source.startsWith("/_next"))
    redirect(`/admin/seo/redirections?error=${encodeURIComponent("That source path can't be redirected.")}`);
  if (code !== 410 && !destination) redirect("/admin/seo/redirections?error=Add+a+destination.");
  if (destination && normalizeSource(destination) === source) redirect("/admin/seo/redirections?error=A+redirect+can%27t+point+to+itself.");
  const values = { source, destination, code, enabled: form.get("enabled") !== "off" };
  try {
    if (id) await db.update(schema.redirect).set(values).where(eq(schema.redirect.id, id));
    else await db.insert(schema.redirect).values(values);
  } catch {
    redirect("/admin/seo/redirections?error=A+redirect+for+that+source+already+exists.");
  }
  clearRedirectCache();
  redirect(`/admin/seo/redirections?message=${id ? "Redirect+updated." : "Redirect+added."}`);
}

export async function toggleRedirect(id: number, enabled: boolean) {
  if (!(await requireStaff())) return;
  await db.update(schema.redirect).set({ enabled }).where(eq(schema.redirect.id, id));
  clearRedirectCache();
  redirect("/admin/seo/redirections");
}

export async function deleteRedirect(id: number) {
  if (!(await requireStaff())) return;
  await db.delete(schema.redirect).where(eq(schema.redirect.id, id));
  clearRedirectCache();
  redirect("/admin/seo/redirections?message=Redirect+deleted.");
}
