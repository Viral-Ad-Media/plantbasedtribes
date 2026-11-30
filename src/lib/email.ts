import "server-only";

/**
 * Sends transactional email through Resend (https://resend.com) when
 * RESEND_API_KEY is set. Without a key the message is written to the server
 * log instead, so password reset still works in development.
 */
export async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Plant Based Tribes <no-reply@plantbasedtribes.com>";
  if (!key) {
    console.info(`[email] RESEND_API_KEY not set. Would send to ${to}: ${subject}\n${text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) console.error(`[email] Resend responded ${res.status}: ${await res.text()}`);
}
