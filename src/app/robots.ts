import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";
import { getGeneralSettings } from "@/lib/settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { discourageSearch } = await getGeneralSettings();
  if (discourageSearch) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/api/", "/go/"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
