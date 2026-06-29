import Link from "next/link";
import type { DocPage } from "@/lib/docs";

export function DocArticle({ page }: { page: DocPage }) {
  const appBase = (
    process.env.NEXT_PUBLIC_SEARCHWEAVE_APP_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");
  return (
    <article className="docs-content">
      <span className="eyebrow">{page.category}</span>
      <h1 style={{ marginTop: 12 }}>{page.title}</h1>
      <p className="lead" style={{ marginTop: 18 }}>{page.summary}</p>

      {page.appLink && (
        <div className="docs-actions">
          <a className="btn btn-primary" href={`${appBase}${page.appLink}`}>
            Open this feature
          </a>
          <Link className="btn btn-secondary" href="/docs">
            Browse all guides
          </Link>
        </div>
      )}

      {page.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.image && (
            <img
              src={section.image}
              alt={`${page.title} visual guide`}
              loading="lazy"
              style={{
                width: "100%",
                borderRadius: 18,
                border: "1px solid var(--line)",
                margin: "20px 0",
              }}
            />
          )}
          {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.bullets && (
            <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>
          )}
          {section.steps && (
            <ol>{section.steps.map((item) => <li key={item}>{item}</li>)}</ol>
          )}
          {section.code && <pre><code>{section.code}</code></pre>}
          {section.callout && <div className="docs-callout">{section.callout}</div>}
        </section>
      ))}
    </article>
  );
}
