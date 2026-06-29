import Link from "next/link";
import { Brand } from "./Brand";
import { DocsSearch } from "./DocsSearch";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav className="nav" aria-label="Main navigation">
          <Link href="/product">Product</Link>
          <Link href="/features">Features</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/security">Security</Link>
          <Link href="/docs">Docs</Link>
          <Link href="/changelog">Changelog</Link>
        </nav>
        <div className="nav-actions">
          <DocsSearch compact />
          <Link className="btn btn-secondary" href="/portal/login">Sign in</Link>
          <Link className="btn btn-primary" href="/contact">Request demo</Link>
        </div>
      </div>
    </header>
  );
}
