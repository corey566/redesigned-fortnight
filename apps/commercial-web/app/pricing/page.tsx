import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";

const plans = [
  {
    name: "Professional", price: "Custom", body: "For a focused publishing operation.",
    features: ["Core research and planning", "Limited workspaces and sites", "Cloudflare and server connections", "Stable updates", "Standard support"],
  },
  {
    name: "Agency", price: "Custom", body: "For multi-client SEO and publishing teams.", popular: true,
    features: ["Multiple organizations and workspaces", "Higher domain and server limits", "Advanced approvals", "Team roles", "Priority support"],
  },
  {
    name: "Enterprise", price: "Contact sales", body: "For self-hosted and controlled environments.",
    features: ["Self-hosted commercial license", "SSO-ready architecture", "Private models and update channels", "Offline grace licensing", "Enterprise onboarding"],
  },
];

export default function PricingPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Pricing</span>
          <h1 style={{ marginTop: 12 }}>Licensing built around real operations.</h1>
          <p className="lead">
            Plans are based on workspaces, managed sites, domains, servers, AI usage,
            update access, and support requirements.
          </p>
        </div>
      </section>
      <section className="section">
        <div className="container grid-3">
          {plans.map((plan) => (
            <article className={`card price-card ${plan.popular ? "popular" : ""}`} key={plan.name}>
              {plan.popular && <span className="badge">Best for agencies</span>}
              <h2 style={{ fontSize: "1.8rem", marginTop: 16 }}>{plan.name}</h2>
              <div className="price">{plan.price}</div>
              <p>{plan.body}</p>
              <ul className="feature-list">{plan.features.map((item) => <li key={item}>{item}</li>)}</ul>
              <Link href="/contact" className="btn btn-primary" style={{ marginTop: 22, width: "100%" }}>
                Request proposal
              </Link>
            </article>
          ))}
        </div>
        <div className="container" style={{ marginTop: 28 }}>
          <div className="notice">
            Final entitlements and deployment rights are defined in the commercial agreement and signed license document.
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
