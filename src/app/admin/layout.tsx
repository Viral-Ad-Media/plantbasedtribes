import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { getGeneralSettings } from "@/lib/settings";
import { AdminShell } from "./_components/shell";
import "./admin.css";

export const metadata = { title: { default: "Dashboard", template: "%s ‹ Dashboard" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();
  if (!session) redirect("/sign-in");
  const [general, [pending]] = await Promise.all([
    getGeneralSettings(),
    db.select({ n: count() }).from(schema.post).where(eq(schema.post.status, "pending")),
  ]);
  return (
    <AdminShell user={{ name: session.user.name, email: session.user.email, role: session.role }} siteTitle={general.siteTitle} pendingCount={pending?.n ?? 0}>
      {children}
    </AdminShell>
  );
}
