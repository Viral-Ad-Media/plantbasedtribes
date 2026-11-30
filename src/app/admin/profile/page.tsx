import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import { Heading, Notice } from "../_components/ui";
import { UserForm } from "../_components/user-form";

export const metadata = { title: "Profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ message?: string; error?: string }> }) {
  const session = (await requireStaff())!;
  const [u] = await db.select().from(schema.user).where(eq(schema.user.id, session.user.id)).limit(1);
  const { message, error } = await searchParams;
  return (
    <div>
      <Heading title="Profile" />
      {message && <Notice>{message}</Notice>}
      {error && <Notice type="error">{error}</Notice>}
      <UserForm user={u} canChangeRole={false} />
    </div>
  );
}
