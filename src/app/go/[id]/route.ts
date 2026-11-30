import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Affiliate link cloaking + click counting: /go/<product id> → the product URL. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [p] = Number.isInteger(id) ? await db.select({ url: schema.product.url }).from(schema.product).where(eq(schema.product.id, id)).limit(1) : [];
  if (!p || !/^https?:\/\//.test(p.url)) return Response.redirect(new URL("/", req.url), 302);
  await db.update(schema.product).set({ clicks: sql`${schema.product.clicks} + 1` }).where(eq(schema.product.id, id));
  return new Response(null, { status: 302, headers: { Location: p.url, "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" } });
}
