import Link from "next/link";
import { docsNavigation } from "@/lib/docs";

export default function DocsIndexPage() {
  return (
    <div className="docs-content">
      <span className="eyebrow">All guides</span>
      <h1 style={{ marginTop: 12 }}>SearchWeave documentation</h1>
      <p className="lead" style={{ marginTop: 16 }}>
        Start with initial setup, then follow the real workflow from research through
        infrastructure, deployment, publishing, and maintenance.
      </p>

      {docsNavigation.map((group) => (
        <section key={group.category}>
          <h2>{group.category}</h2>
          <div className="grid-2">
            {group.pages.map((page) => (
              <Link className="card" key={page.slug} href={`/docs/${page.slug}`}>
                <h3>{page.title}</h3>
                <p>{page.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
