"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";

const Product = z.object({
  name: z.string().trim().min(1, "Add a product name").max(200),
  url: z.string().trim().regex(/^https?:\/\//, "The product URL must start with http:// or https://").max(2000),
  image: z.string().trim().max(1000).transform((v) => v || null),
  imageAlt: z.string().trim().max(200).transform((v) => v || null),
  description: z.string().trim().max(1000),
  price: z.string().trim().max(50).transform((v) => v || null),
  rating: z.string().trim().max(50).transform((v) => v || null),
  pros: z.string().max(2000),
  cons: z.string().max(2000),
  buttonText: z.string().trim().min(1).max(60),
  badge: z.string().trim().max(40).transform((v) => v || null),
  layout: z.enum(["horizontal", "vertical", "compact"]),
  buttonColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sponsored: z.boolean(),
});
export type ProductInput = z.input<typeof Product>;

export async function saveProduct(id: number | null, input: ProductInput): Promise<{ ok: false; error: string } | { ok: true; id: number }> {
  if (!(await requireStaff())) return { ok: false, error: "You need to be signed in." };
  const parsed = Product.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(" ") };
  let pid = id;
  if (id) await db.update(schema.product).set({ ...parsed.data, updatedAt: new Date() }).where(eq(schema.product.id, id));
  else pid = (await db.insert(schema.product).values(parsed.data).returning({ id: schema.product.id }))[0].id;
  revalidatePath("/", "layout");
  return { ok: true, id: pid! };
}

export async function deleteProduct(id: number) {
  if (!(await requireStaff())) return;
  await db.delete(schema.product).where(eq(schema.product.id, id));
  revalidatePath("/", "layout");
  redirect("/admin/products?message=Product+deleted.+Remove+its+%5Bproduct%5D+shortcode+from+any+posts.");
}
