import { PublicShell } from "@/components/PublicShell";

const groups = [
  {
    title: "Research and intelligence",
    items: ["Main-site crawling", "Competitor discovery", "Technical comparison", "Keyword and topic gaps", "Search-intent gaps", "Freshness analysis", "Opportunity confidence"],
  },
  {
    title: "Niche network planning",
    items: ["Automatic site candidates", "Content silos", "Domain recommendations", "Server recommendations", "Publishing cadence", "Link policy", "Risk and cost estimates"],
  },
  {
    title: "Cloudflare and domains",
    items: ["Account discovery", "Zone import", "DNS synchronization", "Apex/subdomain parsing", "Pages and Workers awareness", "Tunnel bindings", "Drift reconciliation"],
  },
  {
    title: "External infrastructure",
    items: ["Outbound deployment agent", "SSH fallback", "Resource limits", "Versioned releases", "Health checks", "Sanitized logs", "Rollback"],
  },
  {
    title: "Content operations",
    items: ["Grounded generation", "Quality gates", "Duplicate checks", "Schema", "Internal linking", "Publishing approvals", "Refresh workflows"],
  },
  {
    title: "Commercial operations",
    items: ["Signed offline licenses", "Activation limits", "Customer portal", "Billing portal", "Signed releases", "Support tickets", "Versioned docs"],
  },
];

export default function FeaturesPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Features</span>
          <h1 style={{ marginTop: 12 }}>One system from evidence to operation.</h1>
          <p className="lead">
            The platform connects SEO intelligence with the infrastructure and governance needed
            to execute responsibly at scale.
          </p>
        </div>
      </section>
      <section className="section">
        <div className="container grid-3">
          {groups.map((group, index) => (
            <article className="card" key={group.title}>
              <div className="icon-box">{String(index + 1).padStart(2, "0")}</div>
              <h3>{group.title}</h3>
              <ul className="feature-list">
                {group.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
