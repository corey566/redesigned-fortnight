"use client";

import { useEffect, useState } from "react";
import { PortalLoading, usePortalIdentity } from "@/components/PortalGate";
import { PortalShell } from "@/components/PortalShell";
import { apiRequest } from "@/lib/api";

interface Release {
  id: string;
  version: string;
  channel: string;
  artifactUrl: string;
  artifactSha256: string;
  notes: string;
  minimumVersion?: string;
  publishedAt?: string;
}

export default function DownloadsPage() {
  const { identity, loading } = usePortalIdentity();
  const [releases, setReleases] = useState<Release[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!identity) return;
    apiRequest<Release[]>("/releases").then(setReleases).catch((e) => setError(e.message));
  }, [identity]);

  if (loading || !identity) return <PortalShell><PortalLoading /></PortalShell>;

  return (
    <PortalShell>
      <div className="portal-top">
        <div><span className="eyebrow">Updates</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Downloads</h1></div>
      </div>
      {error && <div className="notice">{error}</div>}
      <div style={{ display: "grid", gap: 20 }}>
        {releases.map((release) => (
          <article className="card" key={release.id}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
              <div>
                <span className="badge">{release.channel}</span>
                <h2 style={{ fontSize: "2rem", marginTop: 12 }}>SearchWeave {release.version}</h2>
                <p>{release.publishedAt ? new Date(release.publishedAt).toLocaleDateString() : "Draft"}</p>
              </div>
              <a className="btn btn-primary" href={release.artifactUrl}>Download release</a>
            </div>
            <h3 style={{ marginTop: 20 }}>Release notes</h3>
            <p style={{ whiteSpace: "pre-wrap" }}>{release.notes}</p>
            <h3 style={{ marginTop: 20 }}>SHA-256</h3>
            <div className="code">{release.artifactSha256}</div>
            {release.minimumVersion && <p>Minimum supported upgrade source: {release.minimumVersion}</p>}
          </article>
        ))}
        {!releases.length && !error && <div className="card">No published releases are available.</div>}
      </div>
    </PortalShell>
  );
}
