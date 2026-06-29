"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminIdentity } from "@/components/AdminGate";
import { PortalLoading } from "@/components/PortalGate";
import { apiRequest } from "@/lib/api";

interface Organization { id: string; name: string; slug: string; }
interface License { id: string; organizationId: string; edition: string; status: string; activationKey?: string; featureKeys: string[]; maximumActivations: number; activations?: unknown[]; createdAt: string; organization?: { name: string; slug: string }; }
const defaultFeatures = "crawler,competitorAnalysis,ai,cloudflare,domains,externalDeployment,publishing,googleSearchConsole,backups,updates";

export default function LicensesAdminPage() {
  const { identity, loading } = useAdminIdentity();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ organizationId: "", edition: "agency", features: defaultFeatures, limits: '{"workspaces":10,"users":25,"domains":100,"servers":20,"nicheSites":250}', maximumActivations: "5", offlineGraceDays: "10", expiresAt: "" });

  async function load() { const [orgs, issued] = await Promise.all([apiRequest<Organization[]>("/organizations"), apiRequest<License[]>("/licenses")]); setOrganizations(orgs); setLicenses(issued); setForm((current) => ({ ...current, organizationId: current.organizationId || orgs[0]?.id || "" })); }
  useEffect(() => { if (identity?.user.isPlatformAdmin) load().catch((e) => setMessage(e.message)); }, [identity]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setMessage("");
    try {
      const result = await apiRequest<{ activationKey: string }>("/licenses", { method: "POST", body: JSON.stringify({ organizationId: form.organizationId, edition: form.edition, featureKeys: form.features.split(",").map((x) => x.trim()).filter(Boolean), limits: JSON.parse(form.limits), maximumActivations: Number(form.maximumActivations), offlineGraceDays: Number(form.offlineGraceDays), expiresAt: form.expiresAt || undefined }) });
      setMessage(`License issued. Activation key: ${result.activationKey}`); await load();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Unable to issue license."); }
  }

  if (loading || !identity?.user.isPlatformAdmin) return <AdminShell><PortalLoading /></AdminShell>;
  return <AdminShell><div className="portal-top"><div><span className="eyebrow">Entitlements</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>License operations</h1></div></div>{message && <div className="notice" style={{ marginBottom: 22, overflowWrap: "anywhere" }}>{message}</div>}<div className="grid-2"><form className="card form" onSubmit={submit}><h2>Issue license</h2><div className="field"><label>Organization</label><select value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })} required>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name} ({org.slug})</option>)}</select></div><div className="field"><label>Edition</label><input value={form.edition} onChange={(e) => setForm({ ...form, edition: e.target.value })} required /></div><div className="field"><label>Feature keys, comma separated</label><textarea rows={4} value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} /></div><div className="field"><label>Limits JSON</label><textarea rows={5} value={form.limits} onChange={(e) => setForm({ ...form, limits: e.target.value })} /></div><div className="grid-2"><div className="field"><label>Maximum activations</label><input type="number" min="1" value={form.maximumActivations} onChange={(e) => setForm({ ...form, maximumActivations: e.target.value })} /></div><div className="field"><label>Offline grace days</label><input type="number" min="0" value={form.offlineGraceDays} onChange={(e) => setForm({ ...form, offlineGraceDays: e.target.value })} /></div></div><div className="field"><label>Expiration (optional)</label><input type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} /></div><button className="btn btn-primary" type="submit">Issue signed license</button></form><div className="card"><h2>Security note</h2><p>Activation keys are encrypted at rest and visible only to platform administrators and authorized customer billing administrators. Private signing keys must remain in the commercial service secret manager.</p></div></div><div className="table-wrap" style={{ marginTop: 28 }}><table><thead><tr><th>Organization</th><th>Edition</th><th>Status</th><th>Features</th><th>Activations</th><th>Created</th></tr></thead><tbody>{licenses.map((license) => <tr key={license.id}><td>{license.organization?.name ?? license.organizationId}</td><td>{license.edition}</td><td>{license.status}</td><td>{license.featureKeys.join(", ")}</td><td>{license.activations?.length ?? 0}/{license.maximumActivations}</td><td>{new Date(license.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div></AdminShell>;
}
