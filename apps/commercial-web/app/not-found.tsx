import Link from "next/link";
import { PublicShell } from "@/components/PublicShell";

export default function NotFoundPage() {
  return (
    <PublicShell>
      <section className="section">
        <div className="container" style={{ maxWidth: 760 }}>
          <span className="eyebrow">404</span>
          <h1 style={{ marginTop: 12 }}>This page is not available.</h1>
          <p className="lead" style={{ marginTop: 18 }}>
            Return to the product site or search the complete documentation.
          </p>
          <div className="hero-actions" style={{ marginTop: 24 }}>
            <Link className="btn btn-primary" href="/">Home</Link>
            <Link className="btn btn-secondary" href="/docs">Documentation</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
