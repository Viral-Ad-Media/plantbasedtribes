"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { auth, getSession, requireAdmin, ROLES } from "@/lib/auth";

const isRole = (r: unknown): r is keyof typeof ROLES => typeof r === "string" && r in ROLES;

export async function createUser(form: FormData) {
  if (!(await requireAdmin())) redirect("/admin");
  const email = String(form.get("email") || "").trim().toLowerCase();
  const name = String(form.get("name") || "").trim() || email.split("@")[0];
  const password = String(form.get("password") || "");
  const role = isRole(form.get("role")) ? String(form.get("role")) : "reader";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect("/admin/users/new?error=Enter+a+valid+email+address.");
  if (password.length < 10) redirect("/admin/users/new?error=The+password+must+be+at+least+10+characters.");
  const [exists] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email)).limit(1);
  if (exists) redirect("/admin/users/new?error=That+email+address+is+already+registered.");
  // Create the account without signing the admin in as the new user.
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);
  const user = await ctx.internalAdapter.createUser({ email, name, emailVerified: false });
  await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: hash });
  await db.update(schema.user).set({ role }).where(eq(schema.user.id, user.id));
  revalidatePath("/admin/users");
  redirect(`/admin/users?message=${encodeURIComponent(`New user ${email} created.`)}`);
}

export async function updateUser(id: string, form: FormData) {
  const session = await getSession();
  const admin = await requireAdmin();
  const self = session?.user.id === id;
  if (!admin && !self) redirect("/admin");
  const name = String(form.get("name") || "").trim();
  const set: Partial<typeof schema.user.$inferInsert> = { updatedAt: new Date() };
  if (name) set.name = name;
  const role = form.get("role");
  if (admin && isRole(role) && !self) set.role = role;
  await db.update(schema.user).set(set).where(eq(schema.user.id, id));
  const password = String(form.get("password") || "");
  if (password) {
    if (password.length < 10) redirect(`${self ? "/admin/profile" : `/admin/users/${id}`}?error=The+password+must+be+at+least+10+characters.`);
    const ctx = await auth.$context;
    await ctx.internalAdapter.updatePassword(id, await ctx.password.hash(password));
  }
  revalidatePath("/admin", "layout");
  redirect(`${self && !form.get("from_users") ? "/admin/profile" : `/admin/users/${id}`}?message=${self ? "Profile+updated." : "User+updated."}`);
}

export async function bulkUsers(form: FormData) {
  const admin = await requireAdmin();
  if (!admin) redirect("/admin");
  const ids = form.getAll("ids").map(String).filter((id) => id !== admin.user.id);
  const action = String(form.get("action") || "");
  const newRole = form.get("new_role");
  if (action === "delete") for (const id of ids) await db.delete(schema.user).where(eq(schema.user.id, id));
  else if (isRole(newRole)) for (const id of ids) await db.update(schema.user).set({ role: newRole }).where(eq(schema.user.id, id));
  revalidatePath("/admin/users");
  redirect(`/admin/users?message=${encodeURIComponent(action === "delete" ? `${ids.length} user(s) deleted. Their posts were kept.` : `Changed roles for ${ids.length} user(s).`)}`);
}
