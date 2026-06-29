import type { MetadataRoute } from "next";

export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  const base = process.env.COMMERCIAL_WEB_URL ?? "http://localhost:4100";
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/portal/"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
