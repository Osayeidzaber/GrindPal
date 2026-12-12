import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";

// Only the public pages. (/pal is a dev-only page and 404s in production.)
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/about`, changeFrequency: "monthly", priority: 0.6 },
  ];
}
