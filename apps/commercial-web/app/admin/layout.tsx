import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Platform Administration",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
