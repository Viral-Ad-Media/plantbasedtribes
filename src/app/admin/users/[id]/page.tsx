import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Heading, Notice } from "../../_components/ui";
import { UserForm } from "../../_components/user-form";

export const metadata = { title: "Edit User" };

export default async function EditUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string; error?: string }> }) {
  const me = await requireAdmin();
  if (!me) redirect("/admin");
  const { id } = await params;
  if (id === me.user.id) redirect("/admin/profile");
  const [u] = await db.select().from(schema.user).where(eq(schema.user.id, id)).limit(1);
  if (!u) notFound();
  const { message, error } = await searchParams;
  return (
    <div>
      <Heading title={`Edit User ${u.name}`} action={{ href: "/admin/users/new", label: "Add New User" }} />
      {message && <Notice>{message}</Notice>}
      {error && <Notice type="error">{error}</Notice>}
      <UserForm user={u} canChangeRole fromUsers />
    </div>
  );
}
