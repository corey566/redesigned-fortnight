import { ContactForm } from "@/components/ContactForm";
import { PublicShell } from "@/components/PublicShell";

export default function ContactPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Contact</span>
          <h1 style={{ marginTop: 12 }}>Bring the workflow you need to automate.</h1>
          <p className="lead">
            Include the main sites, approximate number of niche sites, target markets,
            infrastructure preferences, team size, and self-hosting requirements.
          </p>
        </div>
      </section>
      <section className="section">
        <div className="container grid-2">
          <div className="section-heading">
            <span className="eyebrow">Guided demo</span>
            <h2>See the full path, not a collection of screenshots.</h2>
            <p className="lead">
              The demonstration covers competitor analysis, automatic planning,
              Cloudflare domain discovery, external server assignment, deployment policy,
              readiness checks, publishing, and monitoring.
            </p>
            <div className="notice">
              Do not include passwords, API tokens, private keys, or customer-confidential content.
            </div>
          </div>
          <ContactForm />
        </div>
      </section>
    </PublicShell>
  );
}
