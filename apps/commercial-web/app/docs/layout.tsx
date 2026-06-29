import { PublicShell } from "@/components/PublicShell";
import { DocsSearch } from "@/components/DocsSearch";
import { DocsSidebar } from "@/components/DocsSidebar";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PublicShell>
      <section className="page-hero" style={{ paddingBottom: 34 }}>
        <div className="container">
          <span className="eyebrow">Documentation</span>
          <h1 style={{ fontSize: "clamp(2.5rem,6vw,5rem)", marginTop: 12 }}>
            Find the exact next step.
          </h1>
          <p className="lead" style={{ margin: "16px 0 24px" }}>
            Every setup guide links to the matching application screen. No empty pages,
            mystery buttons, or instructions that leave you stranded.
          </p>
          <DocsSearch />
        </div>
      </section>
      <section className="section">
        <div className="container docs-shell">
          <DocsSidebar />
          {children}
        </div>
      </section>
    </PublicShell>
  );
}
