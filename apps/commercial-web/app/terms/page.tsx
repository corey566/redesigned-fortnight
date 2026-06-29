import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <PublicShell>
      <section className="section"><div className="container prose-page">
        <span className="eyebrow">Legal</span><h1>Service terms</h1>
        <p>Effective June 29, 2026. These baseline terms apply together with the applicable order form, license entitlement, and support terms.</p>
        <h2>License</h2><p>SearchWeave is proprietary software. Customers receive a limited, non-exclusive, non-transferable right to use the purchased edition within the licensed limits. Ownership and intellectual-property rights remain with the software operator and its licensors.</p>
        <h2>Acceptable use</h2><p>Customers must use the service lawfully, respect third-party rights and platform rules, secure their accounts and infrastructure, and review automated actions before enabling unattended production changes.</p>
        <h2>Customer responsibility</h2><p>Customers control connected domains, Cloudflare accounts, servers, content, data sources, deployment approvals, and compliance decisions. SearchWeave does not guarantee rankings, traffic, revenue, indexing, or uninterrupted third-party integrations.</p>
        <h2>Fees and renewal</h2><p>Fees, taxes, renewal, cancellation, refund eligibility, usage limits, and support levels are defined in the order form or checkout terms.</p>
        <h2>Updates and availability</h2><p>Security and compatibility updates may be required. Self-hosted customers are responsible for backups, supported infrastructure, update scheduling, and recovery testing unless managed services were purchased.</p>
        <h2>Confidentiality and data</h2><p>Each party must protect the other party’s confidential information. Data-processing obligations may be documented in a separate agreement.</p>
        <h2>Warranty and liability</h2><p>Any warranties, disclaimers, liability caps, indemnities, governing law, and dispute terms are those stated in the signed order form or master agreement.</p>
        <h2>Contact</h2><p>Use the contact page for contractual and legal notices unless a signed agreement specifies another address.</p>
      </div></section>
    </PublicShell>
  );
}
