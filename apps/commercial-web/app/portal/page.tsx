"use client";

import Link from "next/link";
import { PortalLoading, usePortalIdentity } from "@/components/PortalGate";
import { PortalShell } from "@/components/PortalShell";

export default function PortalOverviewPage() {
  const { identity, loading } = usePortalIdentity();
  if (loading || !identity) return <PortalShell><PortalLoading /></PortalShell>;

  return (
    <PortalShell>
      <div className="portal-top">
        <div>
          <span className="eyebrow">Customer portal</span>
          <h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Welcome, {identity.user.displayName}.</h1>
          <p className="muted">{identity.organization.name} · {identity.role}</p>
        </div>
        <a className="btn btn-primary" href={process.env.NEXT_PUBLIC_SEARCHWEAVE_APP_URL ?? "http://localhost:3000"}>
          Open SearchWeave
        </a>
      </div>

      <div className="grid-3">
        <Link href="/portal/licenses" className="card">
          <div className="icon-box">L</div>
          <h3>Licenses and installations</h3>
          <p>Review entitlements, expiration, activation limits, and active installations.</p>
        </Link>
        <Link href="/portal/downloads" className="card">
          <div className="icon-box">D</div>
          <h3>Signed releases</h3>
          <p>Download approved release artifacts and review migration and compatibility notes.</p>
        </Link>
        <Link href="/portal/support" className="card">
          <div className="icon-box">S</div>
          <h3>Support</h3>
          <p>Open tickets with version, environment, and sanitized diagnostics.</p>
        </Link>
      </div>

      {identity.user.isPlatformAdmin && (
        <div className="notice" style={{ marginTop: 28 }}>
          Platform administrator access is enabled. <Link href="/admin">Open the commercial control center</Link>.
        </div>
      )}

      <div className="notice" style={{ marginTop: 18 }}>
        Never paste API tokens, private keys, database passwords, or unredacted diagnostics into a support ticket.
      </div>
    </PortalShell>
  );
}
