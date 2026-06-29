import Link from "next/link";
import { LoginForm } from "@/components/AuthForm";
import { PublicShell } from "@/components/PublicShell";

export default function PortalLoginPage() {
  return (
    <PublicShell>
      <section className="section section-soft">
        <div className="container" style={{ maxWidth: 520 }}>
          <div className="section-heading">
            <span className="eyebrow">Customer portal</span>
            <h1 style={{ fontSize: "3rem" }}>Sign in</h1>
            <p className="lead">Manage licenses, installations, releases, billing, and support.</p>
          </div>
          <LoginForm />
          <p className="muted" style={{ marginTop: 18 }}>
            New customer? <Link href="/portal/register" style={{ color: "var(--brand-dark)", fontWeight: 800 }}>Create an organization</Link>
          </p>
        </div>
      </section>
    </PublicShell>
  );
}
