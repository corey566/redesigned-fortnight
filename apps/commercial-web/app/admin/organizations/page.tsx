"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminIdentity } from "@/components/AdminGate";
import { PortalLoading } from "@/components/PortalGate";
import { apiRequest } from "@/lib/api";

interface Organization {
  id: string; name: string; slug: string; subscriptionStatus?: string; subscriptionPlan?: string;
  subscriptionCurrentPeriodEnd?: string; memberCount: number; licenseCount: number; activeInstallationCount: number; createdAt: string;
}

export default function OrganizationsAdminPage() {
  const { identity, loading } = useAdminIdentity();
  const [rows, setRows] = useState<Organization[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { if (identity?.user.isPlatformAdmin) apiRequest<Organization[]>("/organizations").then(setRows).catch((e) => setError(e.message)); }, [identity]);
  if (loading || !identity?.user.isPlatformAdmin) return <AdminShell><PortalLoading /></AdminShell>;
  return <AdminShell><div className="portal-top"><div><span className="eyebrow">Customers</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Organizations</h1></div></div>{error && <div className="notice">{error}</div>}<div className="table-wrap"><table><thead><tr><th>Organization</th><th>Plan</th><th>Members</th><th>Licenses</th><th>Active installs</th><th>Created</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><br/><small>{row.slug}<br/>{row.id}</small></td><td>{row.subscriptionPlan ?? "Manual"}<br/><small>{row.subscriptionStatus ?? "No subscription"}</small></td><td>{row.memberCount}</td><td>{row.licenseCount}</td><td>{row.activeInstallationCount}</td><td>{new Date(row.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>{!rows.length && !error && <div className="card">No organizations found.</div>}</AdminShell>;
}
