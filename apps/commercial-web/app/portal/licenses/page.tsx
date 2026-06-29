"use client";

import { useEffect, useState } from "react";
import { PortalLoading, usePortalIdentity } from "@/components/PortalGate";
import { PortalShell } from "@/components/PortalShell";
import { apiRequest } from "@/lib/api";

interface Activation {
  id: string;
  installationId: string;
  installationName?: string;
  status: string;
  activatedAt: string;
  lastCheckedAt: string;
  appVersion?: string;
}
interface License {
  id: string;
  edition: string;
  status: string;
  featureKeys: string[];
  limits: Record<string, number>;
  activationKey?: string;
  expiresAt?: string;
  maximumActivations: number;
  activations: Activation[];
}

export default function LicensesPage() {
  const { identity, loading } = usePortalIdentity();
  const [licenses, setLicenses] = useState<License[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  function load() {
    apiRequest<License[]>("/licenses").then(setLicenses).catch((e) => setError(e.message));
  }

  useEffect(() => {
    if (identity) load();
  }, [identity]);

  async function deactivate(id: string) {
    setError("");
    try {
      await apiRequest(`/licenses/activations/${id}/deactivate`, { method: "POST" });
      setLicenses((current) =>
        current.map((license) => ({
          ...license,
          activations: license.activations.map((activation) =>
            activation.id === id ? { ...activation, status: "DEACTIVATED" } : activation,
          ),
        })),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to deactivate installation.");
    }
  }

  async function copyKey(license: License) {
    if (!license.activationKey) return;
    try {
      await navigator.clipboard.writeText(license.activationKey);
      setCopied(license.id);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setError("The browser could not copy the activation key. Select it manually.");
    }
  }

  if (loading || !identity) return <PortalShell><PortalLoading /></PortalShell>;

  return (
    <PortalShell>
      <div className="portal-top">
        <div><span className="eyebrow">Entitlements</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Licenses</h1></div>
      </div>
      {error && <div className="notice">{error}</div>}
      <div style={{ display: "grid", gap: 22 }}>
        {licenses.map((license) => (
          <article className="card" key={license.id}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 18, flexWrap: "wrap" }}>
              <div>
                <span className="badge">{license.status}</span>
                <h2 style={{ fontSize: "2rem", marginTop: 12, textTransform: "capitalize" }}>{license.edition}</h2>
                <p>
                  {license.expiresAt ? `Expires ${new Date(license.expiresAt).toLocaleDateString()}` : "No fixed expiration"}
                  {" · "}{license.activations.filter((item) => item.status === "ACTIVE").length}/{license.maximumActivations} activations
                </p>
              </div>
              <div>
                <strong>Limits</strong>
                <p>{Object.entries(license.limits).map(([key, value]) => `${key}: ${value}`).join(" · ")}</p>
              </div>
            </div>

            {license.activationKey && (
              <div className="notice" style={{ marginTop: 22 }}>
                <strong>Activation key</strong>
                <p style={{ marginTop: 8 }}>Use this key when activating a SearchWeave installation. Keep it private.</p>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
                  <code style={{ overflowWrap: "anywhere", flex: 1 }}>{license.activationKey}</code>
                  <button className="btn btn-secondary" onClick={() => copyKey(license)}>
                    {copied === license.id ? "Copied" : "Copy key"}
                  </button>
                </div>
              </div>
            )}

            <h3 style={{ marginTop: 24 }}>Features</h3>
            <p>{license.featureKeys.join(", ")}</p>
            <h3 style={{ marginTop: 24 }}>Installations</h3>
            {license.activations.length ? (
              <div className="table-wrap" style={{ marginTop: 12 }}>
                <table>
                  <thead><tr><th>Name</th><th>Status</th><th>Version</th><th>Last checked</th><th /></tr></thead>
                  <tbody>
                    {license.activations.map((activation) => (
                      <tr key={activation.id}>
                        <td>{activation.installationName ?? activation.installationId}</td>
                        <td>{activation.status}</td>
                        <td>{activation.appVersion ?? "Unknown"}</td>
                        <td>{new Date(activation.lastCheckedAt).toLocaleString()}</td>
                        <td>
                          {activation.status === "ACTIVE" && (
                            <button className="btn btn-secondary" onClick={() => deactivate(activation.id)}>Deactivate</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p>No installations are active.</p>}
          </article>
        ))}
        {!licenses.length && !error && <div className="card">No licenses have been issued to this organization.</div>}
      </div>
    </PortalShell>
  );
}
