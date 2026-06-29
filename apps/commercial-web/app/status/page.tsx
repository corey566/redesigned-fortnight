import { PublicShell } from "@/components/PublicShell";

export default function StatusPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Status</span>
          <h1 style={{ marginTop: 12 }}>Service status</h1>
          <p className="lead">Self-hosted SearchWeave installations continue operating independently of this public page.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="card">
            <h2 style={{ fontSize: "1.8rem" }} className="status-good">Commercial services operational</h2>
            <p>Licensing, release metadata, customer portal, documentation, and support endpoints.</p>
            <div className="notice" style={{ marginTop: 20 }}>
              Connect this page to your production uptime provider before launch. It is intentionally static in the source package.
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
