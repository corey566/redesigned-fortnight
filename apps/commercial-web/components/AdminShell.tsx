"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "./Brand";
import { apiRequest } from "@/lib/api";

const links = [
  ["/admin", "Overview"],
  ["/admin/organizations", "Organizations"],
  ["/admin/licenses", "Licenses"],
  ["/admin/releases", "Releases"],
  ["/admin/support", "Support"],
  ["/admin/leads", "Leads"],
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    try { await apiRequest("/auth/logout", { method: "POST" }); }
    finally { router.replace("/portal/login"); router.refresh(); }
  }

  return (
    <div className="portal-shell">
      <aside className="portal-sidebar">
        <Brand light />
        <p style={{ color: "#94a3b8", marginTop: 12, fontSize: ".84rem" }}>Platform administration</p>
        <nav className="portal-nav" aria-label="Platform administration">
          {links.map(([href, label]) => (
            <Link key={href} href={href} style={pathname === href ? { background: "#1e293b", color: "white" } : undefined}>
              {label}
            </Link>
          ))}
          <Link href="/portal">Customer portal</Link>
        </nav>
        <button type="button" onClick={logout} className="btn btn-secondary" style={{ marginTop: 28, width: "100%" }}>
          Sign out
        </button>
      </aside>
      <main className="portal-main">{children}</main>
    </div>
  );
}
