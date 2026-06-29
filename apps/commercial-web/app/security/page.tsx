import { PublicShell } from "@/components/PublicShell";

const controls = [
  ["Identity and tenancy", "Organization-scoped sessions, membership roles, platform administration separation, session expiry, and audit records."],
  ["Credentials", "Scoped integration tokens, encryption-at-rest integration point, masked UI values, secret-redacted logs, and rotation workflows."],
  ["Licensing", "One-time activation keys stored only as hashes and signed offline entitlement documents with controlled grace periods."],
  ["Releases", "Signed release metadata, artifact SHA-256 verification, pre-update backups, compatibility checks, health validation, and rollback."],
  ["Infrastructure", "Signed deployment jobs, outbound agents, constrained execution, host-key verification, approvals, and drift detection."],
  ["Application security", "Origin validation, CORS allowlists, HTTP-only cookies, Argon2id passwords, validation pipes, security headers, and rate limiting."],
];

export default function SecurityPage() {
  return (
    <PublicShell>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Security</span>
          <h1 style={{ marginTop: 12 }}>Automation should remain reviewable and contained.</h1>
          <p className="lead">
            SearchWeave is designed around scoped access, explicit desired state, signed operations,
            auditability, approval gates, and recoverable deployments.
          </p>
        </div>
      </section>
      <section className="section">
        <div className="container grid-2">
          {controls.map(([title, body], index) => (
            <article className="card" key={title}>
              <div className="icon-box">{index + 1}</div>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="section section-soft">
        <div className="container">
          <div className="notice">
            Production security also depends on deployment configuration, operating-system hardening,
            secret management, backups, monitoring, incident response, and regular independent review.
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
