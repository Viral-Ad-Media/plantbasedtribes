"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (sent)
    return (
      <p className="mt-8 rounded-xl border border-line bg-white px-4 py-3 text-ink">
        If an account exists for that email, a reset link is on its way. It works for one hour. Check your spam folder if it doesn&apos;t arrive.
      </p>
    );
  return (
    <form
      className="mt-8 space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setError(null);
        const email = String(new FormData(e.currentTarget).get("email"));
        const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        setPending(false);
        if (res.error) setError(res.error.message ?? "Something went wrong");
        else setSent(true);
      }}
    >
      <label className="block">
        <span className="text-sm font-medium text-ink">Email</span>
        <input name="email" type="email" required autoComplete="email" className="field mt-1.5" />
      </label>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">{error}</p>}
      <button disabled={pending} className="btn w-full">{pending ? "Please wait…" : "Get a reset link"}</button>
      <p className="text-center text-muted"><Link href="/sign-in" className="font-semibold text-leaf-900 underline underline-offset-4">Back to sign in</Link></p>
    </form>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "That reset link is invalid or has expired. Ask for a new one." : null);
  if (!token)
    return (
      <p className="mt-8 text-muted">
        {error ?? "This page needs the link from your reset email."} <Link href="/forgot-password" className="font-semibold text-leaf-900 underline">Request a new link</Link>
      </p>
    );
  return (
    <form
      className="mt-8 space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const newPassword = String(f.get("password"));
        if (newPassword !== String(f.get("confirm"))) return setError("The two passwords don't match.");
        setPending(true);
        const res = await authClient.resetPassword({ newPassword, token });
        setPending(false);
        if (res.error) return setError(res.error.message ?? "That reset link is invalid or has expired.");
        router.push("/sign-in?reset=1");
      }}
    >
      <label className="block">
        <span className="text-sm font-medium text-ink">New password</span>
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className="field mt-1.5" />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-ink">Repeat new password</span>
        <input name="confirm" type="password" required minLength={10} autoComplete="new-password" className="field mt-1.5" />
      </label>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">{error}</p>}
      <button disabled={pending} className="btn w-full">{pending ? "Saving…" : "Save new password"}</button>
    </form>
  );
}
