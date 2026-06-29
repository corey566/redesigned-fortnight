import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";

const features = [
  ["01", "Competitor intelligence", "Crawl and compare main sites, competitors, content, technical signals, search intent, and authority gaps."],
  ["02", "Automatic niche planning", "Turn validated gaps into scored niche-site plans, content clusters, domains, servers, and publishing roadmaps."],
  ["03", "Infrastructure control", "Discover Cloudflare zones, bind domains to servers, deploy remotely, reconcile drift, and monitor health."],
  ["04", "Controlled publishing", "Apply grounding, quality, duplicate, link, budget, approval, and destination policies before publishing."],
  ["05", "Operational automation", "Trigger dependent jobs automatically while blocking actions that lack licensing, setup, permissions, or health."],
  ["06", "Commercial readiness", "License self-hosted installations, distribute signed releases, manage billing, support customers, and version documentation."],
];

export default function HomePage() {
  return (
    <PublicShell>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">AI SEO network operations</span>
            <h1>From competitor gap to deployed niche network.</h1>
            <p className="lead">
              SearchWeave combines research, planning, content operations, Cloudflare,
              external servers, publishing, monitoring, and approvals in one controlled system.
            </p>
            <div className="hero-actions">
              <Link href="/contact" className="btn btn-primary">Request a guided demo</Link>
              <Link href="/product" className="btn btn-secondary">Explore the workflow</Link>
            </div>
            <p className="hero-note">
              Built for agencies, publishers, affiliate teams, and self-hosted enterprise operations.
            </p>
          </div>

          <div className="product-visual" aria-label="SearchWeave workflow preview">
            <div className="visual-toolbar"><span /><span /><span /></div>
            <div className="visual-panel">
              <div className="metric-row">
                <div className="metric"><small>Opportunities</small><strong>18</strong></div>
                <div className="metric"><small>Site plans</small><strong>6</strong></div>
                <div className="metric"><small>Ready to deploy</small><strong>3</strong></div>
              </div>
              <div className="flow">
                {[
                  "Competitor comparison completed",
                  "Content and authority gaps scored",
                  "Niche-site plans generated",
                  "Domains and servers recommended",
                  "Deployment approval requested",
                ].map((item, index) => (
                  <div className="flow-item" key={item}>
                    <span className="flow-index">{index + 1}</span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="logo-strip">
        <div className="container logo-row">
          <span>Cloudflare</span><span>External Servers</span><span>Google Search Console</span>
          <span>Ollama</span><span>OpenAI-compatible</span><span>Strapi</span>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">One operating system</span>
            <h2>Automation that continues beyond the report.</h2>
            <p className="lead">
              SearchWeave does not stop at charts. A completed comparison becomes an execution
              plan with opportunities, niche sites, domains, infrastructure, content, and jobs.
            </p>
          </div>
          <div className="grid-3">
            {features.map(([number, title, body]) => (
              <article className="card" key={title}>
                <div className="icon-box">{number}</div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-soft">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">How it works</span>
            <h2>A connected lifecycle, not disconnected tools.</h2>
          </div>
          <div className="grid-2">
            {[
              ["Connect", "Connect AI, crawler settings, Cloudflare, publishing destinations, and one or more external deployment servers."],
              ["Analyze", "Select the main site and competitors. SearchWeave crawls, compares, scores gaps, and records evidence."],
              ["Plan", "Generate niche-site candidates, content clusters, domain options, server recommendations, budgets, and risk assessments."],
              ["Operate", "Approve or automate deployments, publish content, monitor health, detect drift, refresh pages, and roll back releases."],
            ].map(([title, body], index) => (
              <article className="card step" key={title}>
                <span className="step-number">{index + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta">
            <div>
              <h2>See the complete workflow with your use case.</h2>
              <p>
                Bring a main site, competitors, target markets, and infrastructure requirements.
                The demo follows the real path from comparison through niche planning and deployment.
              </p>
            </div>
            <Link className="btn btn-primary" href="/contact">Book a demo</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
