import Link from "next/link";

export default function DocsNotFound() {
  return (
    <div className="docs-content">
      <span className="eyebrow">Documentation not found</span>
      <h1 style={{ marginTop: 12 }}>This guide does not exist.</h1>
      <p className="lead" style={{ marginTop: 16 }}>
        The link may be outdated. Use documentation search or return to the complete guide list.
      </p>
      <div className="docs-actions">
        <Link className="btn btn-primary" href="/docs">Open documentation</Link>
        <Link className="btn btn-secondary" href="/contact">Report broken link</Link>
      </div>
    </div>
  );
}
