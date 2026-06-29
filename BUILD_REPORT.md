# SearchWeave Phase 5 build report

**Build date:** June 29, 2026  
**Version:** 5.0.0  
**Scope:** Commercial website, customer portal, platform-admin portal, commercial API, licensing, releases, billing integration, support, documentation, deployment assets, and the operational readiness overlay.

## Passed in this build environment

- Clean workspace dependency installation completed.
- `npm audit` reported **0 known dependency vulnerabilities**.
- TypeScript type checking passed for contracts, API, and web workspaces.
- Production builds passed for the NestJS API and Next.js web application using the supported Webpack build path.
- Next.js generated **60 routes**, including protected portal/admin routes and **32 non-empty documentation articles**.
- Documentation validation found no empty sections or duplicate slugs.
- Production HTTP smoke testing passed for **56 routes**, **58 discovered internal links**, and all documentation images.
- Two checksum-tracked SQL migrations passed the database contract validator with **19 required schema contracts**.
- Migrations were applied from a clean PostgreSQL-wire-compatible database with `pgcrypto`, and the bootstrap administrator seed completed.
- The commercial API E2E suite passed:
  - database readiness,
  - invalid-login rejection,
  - administrator authentication,
  - organization listing,
  - request-ID propagation,
  - trusted-origin/CSRF enforcement,
  - server-to-server public requests,
  - customer organization registration,
  - license issuance,
  - organization isolation,
  - activation and refresh,
  - Ed25519 signature verification,
  - cross-organization activation protection,
  - customer deactivation,
  - support visibility,
  - signed release publication,
  - release-channel validation,
  - trusted-origin logout.
- Docker Compose YAML parsed successfully with four services and the expected persistent volume.
- The bundled Nginx configuration passed `nginx -t` after substituting local test upstreams.
- Shell scripts passed Bash syntax validation.

## Defects found and corrected during validation

- Untrusted CORS origins were initially surfaced as generic HTTP 500 responses; they now produce a structured HTTP 403, while rejected preflights receive no CORS permission.
- Cookie-authenticated state changes without an `Origin` header now fail closed.
- Invalid release channels and missing authenticated organizations now return appropriate HTTP errors rather than generic 500 responses.
- Request IP handling now trusts exactly one bundled reverse-proxy hop.
- Request IDs are accepted or generated and returned in `X-Request-Id`.
- License and release signing now use separate Ed25519 key pairs.
- Database migrations include all billing, encrypted activation-key, Stripe event, and subscription fields used by the API.
- A database contract validator was added to prevent future query/migration drift.
- Customer/admin portal pages are excluded from indexing; sitemap and robots metadata were added.
- Documentation deep links, images, legal baseline pages, restore testing, and operator administration were added.

## Included but not executable in this environment

- Docker image build and full Compose runtime: the Docker CLI/daemon was not available.
- Playwright browser execution: the available system Chromium has a managed `URLBlocklist: ["*"]`, and downloading a separate Playwright browser was unavailable. The suite and CI installation steps are included.
- Live Stripe Checkout, Billing Portal, and webhook delivery: no production Stripe credentials were supplied.
- Live SMTP delivery: no production SMTP credentials were supplied.
- Real object-storage/private-registry release download: no production artifact store was supplied.
- Real Cloudflare account, DNS, Pages, Workers, Tunnel, and external-server-agent operations: these belong to the operational SearchWeave repository and require its exact current code and credentials.

## Mandatory production gates

This package is not a substitute for staging certification. Before public launch:

1. Merge and test the readiness overlay against `/opt/searchweave-os`.
2. Build and run every Docker image on the target Linux host.
3. Run migrations against a staging PostgreSQL backup.
4. Run Playwright and screenshot tests in CI/staging.
5. Test real Cloudflare, domain, tunnel, and remote-server workflows with non-production resources.
6. Test Stripe webhook replay/idempotency and SMTP delivery.
7. Run load, failure, tenant-isolation, dependency, and penetration testing.
8. Perform an encrypted backup and isolated restore drill.
9. Store signing keys and encryption secrets in a production secret manager.
10. Obtain legal review of privacy, terms, refund, support, and data-processing documents.
