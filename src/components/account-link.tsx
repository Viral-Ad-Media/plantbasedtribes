"use client";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";

/**
 * The header's Sign in / Account / Admin link.
 *
 * It asks the browser who is signed in instead of the server. Reading the session on the
 * server made the header, and so every page on the site, render on each request and
 * never come from the cache.
 */
export function AccountLink() {
  const { data: session } = authClient.useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const link =
    role && role !== "reader"
      ? { href: "/admin", label: "Admin" }
      : session
        ? { href: "/account", label: "Account" }
        : { href: "/sign-in", label: "Sign in" };
  return (
    <Link href={link.href} className="link-draw ml-2 py-1 text-ink">
      {link.label}
    </Link>
  );
}
