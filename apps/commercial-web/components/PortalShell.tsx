"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "./Brand";
import { apiRequest } from "@/lib/api";

const links = [
  ["/portal", "Overview"],
  ["/portal/licenses", "Licenses"],
  ["/portal/downloads", "Downloads"],
  ["/portal/billing", "Billing"],
  ["/portal/support", "Support"],
];

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } finally {
      router.replace("/portal/login");
      router.refresh();
    }
  }

  return (
    <div className="portal-shell">
      <aside className="portal-sidebar">
        <Brand light />
        <nav className="portal-nav" aria-label="Customer portal">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              style={pathname === href ? { background: "#1e293b", color: "white" } : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={logout}
          className="btn btn-secondary"
          style={{ marginTop: 28, width: "100%" }}
        >
          Sign out
        </button>
      </aside>
      <main className="portal-main">{children}</main>
    </div>
  );
}
