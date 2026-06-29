import { PublicShell } from "@/components/PublicShell";

const releases = [
  {
    version: "5.0.0", date: "Phase 5 baseline", title: "Commercial platform foundation",
    items: ["Marketing site and product documentation", "Customer portal foundation", "Organization-scoped sessions", "Signed offline licensing", "Release manifests and update service", "Stripe billing portal integration", "Support ticket system", "Production Docker and CI assets"],
  },
  {
    version: "4.x", date: "Operational application", title: "SearchWeave control plane",
    items: ["Research and opportunity UI", "Niche-site workflows", "Infrastructure and integration screens", "Automation and analytics views", "Help and onboarding foundations"],
  },
];

export default function ChangelogPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Changelog</span>
          <h1 style={{ marginTop: 12 }}>What changed, and why.</h1>
          <p className="lead">Release notes include features, fixes, security changes, migrations, and known limitations.</p>
        </div>
      </section>
      <section className="section">
        <div className="container" style={{ display: "grid", gap: 24 }}>
          {releases.map((release) => (
            <article className="card" key={release.version}>
              <span className="badge">Version {release.version}</span>
              <h2 style={{ fontSize: "2rem", marginTop: 16 }}>{release.title}</h2>
              <p>{release.date}</p>
              <ul className="feature-list">{release.items.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
