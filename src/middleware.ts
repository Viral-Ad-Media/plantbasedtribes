import { NextResponse, type NextRequest } from "next/server";
import { findRedirect } from "@/lib/redirects";

/** Applies redirects from SEO → Redirections. Rules are cached in memory for a minute. */
export async function middleware(req: NextRequest) {
  const rule = await findRedirect(req.nextUrl.pathname);
  if (!rule) return NextResponse.next();
  if (rule.code === 410) return new NextResponse("This content has been removed.", { status: 410, headers: { "X-Robots-Tag": "noindex" } });
  const dest = /^https?:\/\//.test(rule.destination) ? rule.destination : new URL(rule.destination, req.url).toString();
  return NextResponse.redirect(dest, rule.code as 301 | 302 | 307 | 308);
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|admin|api/|media/|go/|images/|brand/|favicon|icon|apple-icon|manifest.webmanifest|og-default.jpg|robots.txt|sitemap.xml).*)"],
};
