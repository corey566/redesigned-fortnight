import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <PublicShell>
      <section className="section"><div className="container prose-page">
        <span className="eyebrow">Legal</span><h1>Privacy notice</h1>
        <p>Effective June 29, 2026. This notice describes the baseline data practices of the SearchWeave commercial website, customer portal, licensing service, release service, and support system.</p>
        <h2>Information collected</h2><p>We process account and organization details, billing identifiers supplied by our payment provider, license and installation identifiers, support communications, security logs, and sales inquiries. Self-hosted operational SEO data remains in the customer installation unless a separate managed-service agreement states otherwise.</p>
        <h2>Purposes</h2><p>Information is used to provide authentication, licensing, software delivery, billing, support, abuse prevention, auditability, reliability, and legal compliance.</p>
        <h2>Service providers</h2><p>Payment, email, hosting, monitoring, and support providers may process limited information under contractual safeguards. Payment card details are handled by the configured payment provider and are not stored by SearchWeave.</p>
        <h2>Retention and security</h2><p>Records are retained only as needed for service delivery, security, contractual obligations, dispute handling, and applicable law. Administrative access is restricted and sensitive credentials are encrypted or irreversibly hashed as appropriate.</p>
        <h2>Your requests</h2><p>Use the contact page to request access, correction, export, restriction, or deletion where applicable. Identity verification may be required.</p>
        <h2>Changes</h2><p>Material updates will be posted on this page with a revised effective date.</p>
      </div></section>
    </PublicShell>
  );
}
