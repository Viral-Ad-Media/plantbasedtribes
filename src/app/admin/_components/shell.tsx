"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Icons } from "./icons";

type Role = "admin" | "editor" | "author" | "contributor" | "reader";
type Item = { href: string; label: string; icon: keyof typeof Icons; match: RegExp; sub?: { href: string; label: string; match?: RegExp }[]; roles?: Role[]; badge?: number };

export function AdminShell({
  user,
  siteTitle,
  pendingCount,
  children,
}: {
  user: { name: string; email: string; role: Role };
  siteTitle: string;
  pendingCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [folded, setFolded] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const menu: (Item | "sep")[] = [
    { href: "/admin", label: "Dashboard", icon: "dashboard", match: /^\/admin$/, sub: [{ href: "/admin", label: "Home", match: /^\/admin$/ }] },
    "sep",
    {
      href: "/admin/posts",
      label: "Posts",
      icon: "posts",
      badge: pendingCount,
      match: /^\/admin\/(posts|categories|tags)/,
      sub: [
        { href: "/admin/posts", label: "All Posts", match: /^\/admin\/posts(\/\d+)?$/ },
        { href: "/admin/posts/new", label: "Add New Post", match: /^\/admin\/posts\/new/ },
        { href: "/admin/categories", label: "Categories", match: /^\/admin\/categories/ },
        { href: "/admin/tags", label: "Tags", match: /^\/admin\/tags/ },
      ],
    },
    {
      href: "/admin/media",
      label: "Media",
      icon: "media",
      match: /^\/admin\/media/,
      sub: [
        { href: "/admin/media", label: "Library", match: /^\/admin\/media(\/\d+)?$/ },
        { href: "/admin/media/new", label: "Add New Media File", match: /^\/admin\/media\/new/ },
      ],
    },
    {
      href: "/admin/pages",
      label: "Pages",
      icon: "pages",
      match: /^\/admin\/pages/,
      sub: [
        { href: "/admin/pages", label: "All Pages", match: /^\/admin\/pages$/ },
        { href: "/admin/pages/new", label: "Add New Page", match: /^\/admin\/pages\/new/ },
      ],
    },
    {
      href: "/admin/products",
      label: "Products",
      icon: "products",
      match: /^\/admin\/products/,
      sub: [
        { href: "/admin/products", label: "All Products", match: /^\/admin\/products(\/\d+)?$/ },
        { href: "/admin/products/new", label: "Add New Product", match: /^\/admin\/products\/new/ },
      ],
    },
    "sep",
    {
      href: "/admin/appearance",
      label: "Appearance",
      icon: "appearance",
      roles: ["admin"],
      match: /^\/admin\/appearance/,
      sub: [
        { href: "/admin/appearance", label: "Menus", match: /^\/admin\/appearance$/ },
        { href: "/admin/appearance/widgets", label: "Widgets", match: /^\/admin\/appearance\/widgets/ },
      ],
    },
    {
      href: "/admin/seo",
      label: "SEO",
      icon: "seo",
      match: /^\/admin\/seo/,
      sub: [
        { href: "/admin/seo", label: "Content Audit", match: /^\/admin\/seo$/ },
        { href: "/admin/seo/redirections", label: "Redirections", match: /^\/admin\/seo\/redirections/ },
        { href: "/admin/seo/settings", label: "Titles & Scoring", match: /^\/admin\/seo\/settings/ },
      ],
    },
    {
      href: "/admin/users",
      label: "Users",
      icon: "users",
      roles: ["admin"],
      match: /^\/admin\/(users|profile)/,
      sub: [
        { href: "/admin/users", label: "All Users", match: /^\/admin\/users(\/[^/]+)?$/ },
        { href: "/admin/users/new", label: "Add New User", match: /^\/admin\/users\/new/ },
        { href: "/admin/profile", label: "Profile", match: /^\/admin\/profile/ },
      ],
    },
    {
      href: "/admin/profile",
      label: "Profile",
      icon: "users",
      roles: ["editor", "author", "contributor"],
      match: /^\/admin\/profile/,
    },
    {
      href: "/admin/tools",
      label: "Tools",
      icon: "tools",
      roles: ["admin"],
      match: /^\/admin\/tools/,
      sub: [{ href: "/admin/tools", label: "Import & Export", match: /^\/admin\/tools/ }],
    },
    {
      href: "/admin/settings",
      label: "Settings",
      icon: "settings",
      roles: ["admin"],
      match: /^\/admin\/settings/,
      sub: [
        { href: "/admin/settings", label: "General", match: /^\/admin\/settings$/ },
        { href: "/admin/settings/reading", label: "Reading", match: /^\/admin\/settings\/reading/ },
      ],
    },
  ];

  async function signOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="wp">
      <div className="wp-bar">
        <div className="flex items-center">
          <button type="button" className="show-mobile" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            {Icons.menu}
          </button>
          <div className="wp-bar-menu">
            <Link href="/" target="_blank">
              <span className="size-[18px] text-[#9ec9a7]">{Icons.leaf}</span>
              <span className="hide-mobile">{siteTitle}</span>
            </Link>
            <div>
              <Link href="/" target="_blank">Visit Site</Link>
            </div>
          </div>
          <div className="wp-bar-menu">
            <Link href="/admin/posts/new">
              <span aria-hidden className="text-lg leading-none">+</span>
              <span>New</span>
            </Link>
            <div>
              <Link href="/admin/posts/new">Post</Link>
              <Link href="/admin/media/new">Media</Link>
              <Link href="/admin/pages/new">Page</Link>
              <Link href="/admin/products/new">Product</Link>
              {user.role === "admin" && <Link href="/admin/users/new">User</Link>}
            </div>
          </div>
        </div>
        <div className="wp-bar-menu">
          <Link href="/admin/profile">
            <span className="hide-mobile">Howdy, {user.name}</span>
            <span className="grid size-[18px] place-items-center rounded-sm bg-[#50575e] text-[10px] font-semibold uppercase">{user.name.slice(0, 1)}</span>
          </Link>
          <div className="right-0">
            <Link href="/admin/profile">Edit Profile</Link>
            <button type="button" onClick={signOut}>Log Out</button>
          </div>
        </div>
      </div>

      <div className="wp-body">
        <nav aria-label="Main menu" className={`wp-menu ${folded ? "folded" : ""} ${open ? "open" : ""}`}>
          <ul>
            {menu.map((item, i) => {
              if (item === "sep") return <li key={i} className="sep" aria-hidden />;
              if (item.roles && !item.roles.includes(user.role)) return null;
              const current = item.match.test(pathname);
              return (
                <li key={item.href + item.label} className={`top ${current ? "current" : ""}`}>
                  <Link href={item.href} title={folded ? item.label : undefined}>
                    {Icons[item.icon]}
                    {!folded && (
                      <span>
                        {item.label}
                        {!!item.badge && <span className="count">{item.badge}</span>}
                      </span>
                    )}
                  </Link>
                  {current && !folded && item.sub && (
                    <ul className="sub">
                      {item.sub.map((s) => (
                        <li key={s.href}>
                          <Link href={s.href} className={s.match?.test(pathname) ? "current" : ""}>
                            {s.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" className="collapse hide-mobile" onClick={() => setFolded((f) => !f)}>
            <span style={{ transform: folded ? "rotate(180deg)" : undefined }}>{Icons.collapse}</span>
            {!folded && "Collapse menu"}
          </button>
        </nav>
        <div className="wp-content" onClick={() => open && setOpen(false)}>
          <div className="wp-wrap">{children}</div>
        </div>
      </div>
    </div>
  );
}
