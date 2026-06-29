"use client";

import Link from "next/link";
import { AdminShell } from "@/components/AdminShell";
import { useAdminIdentity } from "@/components/AdminGate";
import { PortalLoading } from "@/components/PortalGate";

const cards = [
  ["/admin/organizations", "Organizations", "Review customers, subscriptions, members, licenses, and installations."],
  ["/admin/licenses", "Licensing", "Issue and inspect proprietary SearchWeave entitlements."],
  ["/admin/releases", "Releases", "Publish signed release manifests and compatibility notes."],
  ["/admin/support", "Support", "Review customer tickets and update their status."],
  ["/admin/leads", "Sales leads", "Review demo and contact requests from the public site."],
];

export default function AdminOverviewPage() {
  const { identity, loading } = useAdminIdentity();
  if (loading || !identity?.user.isPlatformAdmin) return <AdminShell><PortalLoading /></AdminShell>;

  return (
    <AdminShell>
      <div className="portal-top"><div><span className="eyebrow">Platform operations</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Commercial control center</h1><p className="muted">Signed in as {identity.user.displayName}</p></div></div>
      <div className="grid-3">
        {cards.map(([href, title, body]) => <Link key={href} href={href} className="card"><h3>{title}</h3><p>{body}</p></Link>)}
      </div>
    </AdminShell>
  );
}
