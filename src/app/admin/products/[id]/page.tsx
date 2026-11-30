import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { Heading, Notice } from "../../_components/ui";
import { ProductDesigner } from "../designer";

export const metadata = { title: "Edit Product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const id = Number((await params).id);
  const [p] = Number.isInteger(id) ? await db.select().from(schema.product).where(eq(schema.product.id, id)).limit(1) : [];
  if (!p) notFound();
  const { saved } = await searchParams;
  return (
    <div>
      <Heading title="Edit Product" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      {saved && <Notice>Product saved. Insert it into a post with <code>[product id=&quot;{id}&quot;]</code> or the + Product button.</Notice>}
      <ProductDesigner
        id={id}
        initial={{
          name: p.name, url: p.url, image: p.image ?? "", imageAlt: p.imageAlt ?? "", description: p.description, price: p.price ?? "", rating: p.rating ?? "",
          pros: p.pros, cons: p.cons, buttonText: p.buttonText, badge: p.badge ?? "", layout: p.layout as "horizontal", buttonColor: p.buttonColor, accentColor: p.accentColor, sponsored: p.sponsored,
        }}
      />
    </div>
  );
}
