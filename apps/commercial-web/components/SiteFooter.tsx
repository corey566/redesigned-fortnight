import Link from "next/link";
import { Brand } from "./Brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Brand light />
            <p style={{ color: "#aebaca", marginTop: 16, maxWidth: 380 }}>
              A controlled operating system for competitor intelligence, niche-site planning,
              publishing, infrastructure automation, and continuous SEO maintenance.
            </p>
          </div>
          <div>
            <div className="footer-title">Product</div>
            <div className="footer-links">
              <Link href="/product">How it works</Link>
              <Link href="/features">Features</Link>
              <Link href="/pricing">Pricing</Link>
              <Link href="/security">Security</Link>
            </div>
          </div>
          <div>
            <div className="footer-title">Resources</div>
            <div className="footer-links">
              <Link href="/docs">Documentation</Link>
              <Link href="/changelog">Changelog</Link>
              <Link href="/contact">Contact</Link>
              <Link href="/status">Status</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
            </div>
          </div>
          <div>
            <div className="footer-title">Customers</div>
            <div className="footer-links">
              <Link href="/portal/login">Customer portal</Link>
              <Link href="/portal/licenses">Licenses</Link>
              <Link href="/portal/downloads">Downloads</Link>
              <Link href="/portal/support">Support</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SearchWeave. Proprietary software by Mohamed Yazeed Faumy.</span>
          <span>
            <a href="https://www.linkedin.com/in/yazeed-faumy-cassim-189278262/" target="_blank" rel="noreferrer">LinkedIn</a>
            {" · "}
            <a href="https://github.com/corey566" target="_blank" rel="noreferrer">GitHub</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
