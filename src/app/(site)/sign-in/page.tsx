import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Welcome back", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  if (await getSession()) redirect("/account");
  const { reset } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-6 pt-12 md:pt-20">
      <h1 className="display text-4xl text-ink md:text-5xl">Welcome back</h1>
      {reset && <p className="mt-6 rounded-xl border border-line bg-white px-4 py-3 text-ink">Your password was changed. Sign in with the new one.</p>}
      <AuthForm mode="sign-in" />
    </div>
  );
}
