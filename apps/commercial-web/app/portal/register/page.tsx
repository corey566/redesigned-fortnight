import Link from "next/link";
import { RegisterForm } from "@/components/AuthForm";
import { PublicShell } from "@/components/PublicShell";

export default function RegisterPage() {
  return (
    <PublicShell>
      <section className="section section-soft">
        <div className="container" style={{ maxWidth: 620 }}>
          <div className="section-heading">
            <span className="eyebrow">Customer portal</span>
            <h1 style={{ fontSize: "3rem" }}>Create an organization</h1>
            <p className="lead">This creates the customer portal organization. Product access still requires an issued license.</p>
          </div>
          <RegisterForm />
          <p className="muted" style={{ marginTop: 18 }}>
            Already registered? <Link href="/portal/login" style={{ color: "var(--brand-dark)", fontWeight: 800 }}>Sign in</Link>
          </p>
        </div>
      </section>
    </PublicShell>
  );
}
