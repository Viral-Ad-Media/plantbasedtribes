import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { db, schema } from "@/db";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    // New sign-ups are readers. Promote an editor with `npm run make-admin`.
    disableSignUp: process.env.DISABLE_SIGNUP === "true",
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "reader", input: false },
    },
  },
  plugins: [nextCookies()],
});

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export const ROLES = {
  admin: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  reader: "Subscriber",
} as const;
export type Role = keyof typeof ROLES;

export function roleOf(session: { user: unknown } | null | undefined): Role | null {
  const r = (session?.user as { role?: string } | undefined)?.role;
  return r && r in ROLES ? (r as Role) : null;
}

/** Administrators only: users, settings. */
export async function requireAdmin() {
  const session = await getSession();
  if (roleOf(session) !== "admin") return null;
  return session;
}

/** Anyone who can use the dashboard: administrators, editors and authors. */
export async function requireStaff() {
  const session = await getSession();
  const role = roleOf(session);
  if (!session || !role || role === "reader") return null;
  return { ...session, role };
}

/** Contributors write and submit for review; everyone else on staff can publish. */
export function canPublish(role: Role | null) {
  return role === "admin" || role === "editor" || role === "author";
}

/** Editors and admins can manage everyone's content; authors and contributors only their own. */
export function canEditOthers(role: Role | null) {
  return role === "admin" || role === "editor";
}
