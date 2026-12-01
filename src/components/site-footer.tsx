import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { getMenus, getWidgets } from "@/lib/settings";

export async function SiteFooter() {
  const [menus, widgets] = await Promise.all([getMenus(), getWidgets()]);
  const LINKS = menus.footer;
  return (
    <footer className="mt-24 border-t border-line bg-surface md:mt-32">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-12 lg:px-10">
        <div className="md:col-span-4">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/brand/leaves.png" alt="" width={44} height={18} />
            <span className="font-display text-lg font-semibold tracking-[-0.02em]">{SITE.name}</span>
          </Link>
          <p className="mt-3 max-w-xs text-muted">{widgets.footerTagline}</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 md:col-span-4">
          {LINKS.map((l) => (
            <Link key={l.href + l.label} href={l.href} target={l.newTab ? "_blank" : undefined} className="flex min-h-10 items-center text-ink">
              <span className="link-draw">{l.label}</span>
            </Link>
          ))}
        </nav>
        <div className="text-sm leading-relaxed text-muted md:col-span-4">
          <p>{widgets.footerNote}</p>
          <p className="mt-3">© {new Date().getFullYear()} {SITE.name}</p>
        </div>
      </div>
    </footer>
  );
}
