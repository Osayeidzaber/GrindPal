import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

// Public pages are open to every crawler, AI crawlers included. App, account and API pages are private.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/about"], disallow: ["/api/", "/dashboard", "/settings", "/family", "/setup"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
