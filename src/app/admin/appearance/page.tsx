import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getAllCategories } from "@/lib/content";
import { getMenus } from "@/lib/settings";
import { Heading, Notice } from "../_components/ui";
import { MenuEditor } from "./menu-editor";

export const metadata = { title: "Menus" };

export default async function Menus({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!(await requireAdmin())) redirect("/admin");
  const [menus, cats, pages] = await Promise.all([
    getMenus(),
    getAllCategories(),
    db.select({ title: schema.post.title, slug: schema.post.slug }).from(schema.post).where(and(eq(schema.post.status, "published"), eq(schema.post.type, "page"))),
  ]);
  const { message } = await searchParams;
  const sources = [
    { group: "Site pages", items: [{ label: "Home", href: "/" }, { label: "Recipes", href: "/plant-based-recipe" }, { label: "Blog", href: "/blog" }, { label: "Tips", href: "/tips" }, { label: "About", href: "/about-author" }, { label: "Search", href: "/search" }] },
    { group: "Pages", items: pages.map((p) => ({ label: p.title, href: `/${p.slug}` })) },
    { group: "Categories", items: cats.map((c) => ({ label: c.name, href: `/category/${c.path}` })) },
  ];
  return (
    <div>
      <Heading title="Menus" />
      {message && <Notice>{message}</Notice>}
      <MenuEditor initial={menus} sources={sources} />
    </div>
  );
}
