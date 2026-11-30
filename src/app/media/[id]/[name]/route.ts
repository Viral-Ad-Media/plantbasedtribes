import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Serves files uploaded through the dashboard's media library. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const [row] = await db.select({ data: schema.media.data, mime: schema.media.mime, size: schema.media.size }).from(schema.media).where(eq(schema.media.id, id)).limit(1);
  if (!row?.data) return new Response("Not found", { status: 404 });
  const body = Buffer.from(row.data, "base64");
  return new Response(body, {
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(body.length),
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
      ...(row.mime === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    },
  });
}
