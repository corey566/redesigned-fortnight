import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.COMMERCIAL_WEB_URL ?? "http://localhost:4100"),
  title: {
    default: "SearchWeave — AI SEO Network Operations",
    template: "%s | SearchWeave",
  },
  description:
    "Analyze competitors, plan niche sites, connect domains and servers, deploy content, and operate an SEO network from one controlled platform.",
  openGraph: {
    title: "SearchWeave",
    description:
      "AI-assisted competitor intelligence, niche-site planning, infrastructure orchestration, publishing, and monitoring.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
