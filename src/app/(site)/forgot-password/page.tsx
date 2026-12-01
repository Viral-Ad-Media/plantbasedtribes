import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/password-reset";

export const metadata: Metadata = { title: "Lost your password?", robots: { index: false } };

export default function Page() {
  return (
    <div className="mx-auto max-w-md px-6 pt-12 md:pt-20">
      <h1 className="display text-4xl text-ink md:text-5xl">Lost your password?</h1>
      <p className="mt-3 text-lg text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <ForgotPasswordForm />
    </div>
  );
}
