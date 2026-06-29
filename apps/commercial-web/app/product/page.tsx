import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";

const stages = [
  ["1", "Research", "Crawl the main site and competitors, combine search data, and identify technical, content, intent, freshness, schema, and authority gaps."],
  ["2", "Opportunity engine", "Score traffic potential, difficulty, commercial relevance, topical fit, cost, risk, and confidence."],
  ["3", "Niche-site planner", "Create a business objective, audience, architecture, content silos, publishing cadence, linking policy, domain, and infrastructure plan."],
  ["4", "Infrastructure orchestration", "Import Cloudflare zones, connect external servers, bind hostnames, preview changes, deploy releases, and reconcile actual state."],
  ["5", "Content operations", "Generate, ground, review, link, publish, refresh, and measure content under explicit quality and budget policies."],
  ["6", "Continuous maintenance", "Monitor sites, servers, domains, SSL, rankings, jobs, costs, stale content, and configuration drift."],
];

export default function ProductPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Product</span>
          <h1 style={{ marginTop: 12 }}>The control plane for an intelligent niche network.</h1>
          <p className="lead">
            SearchWeave coordinates analysis, planning, infrastructure, publishing, and maintenance
            while external servers handle build and runtime workloads.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="grid-2">
            {stages.map(([number, title, body]) => (
              <article className="card step" key={title}>
                <span className="step-number">{number}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-soft">
        <div className="container grid-2">
          <div className="section-heading">
            <span className="eyebrow">Control plane architecture</span>
            <h2>Keep the AI server focused on decisions.</h2>
            <p className="lead">
              Builds, site processes, reverse proxies, static files, and selected databases run on
              connected deployment servers. SearchWeave schedules, signs, observes, and audits the work.
            </p>
          </div>
          <div className="card">
            <pre className="code">{`SearchWeave control plane
        ↓ signed jobs
External deployment servers
        ↓ routes and bindings
Cloudflare / direct DNS / tunnels
        ↓
Managed niche sites`}</pre>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container cta">
          <div>
            <h2>Explore implementation-level documentation.</h2>
            <p>Every major workflow includes configuration steps, direct application links, and troubleshooting.</p>
          </div>
          <Link href="/docs" className="btn btn-primary">Open documentation</Link>
        </div>
      </section>
    </PublicShell>
  );
}
