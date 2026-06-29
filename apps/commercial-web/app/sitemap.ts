import type { MetadataRoute } from "next";
import docs from "@/content/docs.json";

export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.COMMERCIAL_WEB_URL ?? "http://localhost:4100";
  const staticPaths = ["", "/product", "/features", "/pricing", "/security", "/contact", "/changelog", "/status", "/privacy", "/terms", "/docs"];
  const now = new Date();
  return [
    ...staticPaths.map((path) => ({ url: `${base}${path}`, lastModified: now })),
    ...docs.map((page) => ({ url: `${base}/docs/${page.slug}`, lastModified: now })),
  ];
}
