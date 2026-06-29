# SearchWeave Phase 5 Commercial Platform

A production-oriented commercial layer for **SearchWeave OS — Autonomous SEO Intelligence**.

## Included applications

- Public marketing website and product tour
- Search-friendly feature, pricing, security, status, privacy, and terms pages
- Customer registration and organization-isolated portal
- Protected platform-administrator control center
- Organization, lead, support, license, installation, release, and billing operations
- Signed Ed25519 offline licenses and release manifests
- Installation activation, refresh, deactivation, and revocation foundations
- Stripe Checkout and Billing Portal integration
- Versioned, manifest-driven documentation with actionable SearchWeave deep links
- Readiness/licensing overlay for the existing operational SearchWeave application
- Direct PostgreSQL migrations with checksum tracking
- Docker Compose, reverse proxy, health checks, backups, isolated restore tests, and CI

## Applications

| Application | Default URL | Purpose |
|---|---:|---|
| Commercial web | `http://localhost:4100` | Marketing, documentation, customer and admin portals |
| Commercial API | `http://localhost:4101/api/v1` | Auth, organizations, licenses, billing, releases, leads, support |
| Existing SearchWeave OS | `http://localhost:3000` | SEO and infrastructure control plane |

## Local installation

```bash
cp .env.example .env
node scripts/generate-license-keys.mjs > signing-keys.env
# Copy generated values into .env, then securely delete signing-keys.env.
# Replace every CHANGE_ME and example.com value.
node scripts/check-env.mjs .env
./scripts/install.sh
```

The bundled reverse proxy listens on `127.0.0.1:4180`. Terminate public TLS in front of that endpoint. Keep PostgreSQL and the direct application ports private.

## Quality gates

```bash
npm ci
npm run typecheck
npm run db:contract
npm run docs:validate
npm run build
npm audit
npm run smoke:http
npm run test:api-e2e       # requires an isolated PostgreSQL DATABASE_URL
npx playwright test        # browser suite used in CI/staging
bash -n scripts/*.sh
```

## Operational integration

The commercial database is deliberately separate from each customer's operational SEO database. Merge the files in `integration/searchweave-readiness-overlay` into the exact SearchWeave repository, then replace its environment-only status provider with workspace-aware database checks. See `integration/README.md`.

## Release status

The source package is buildable and has passed the checks recorded in `BUILD_REPORT.md`. Public production launch still requires the exact operational SearchWeave merge, real Docker/staging deployment, live Cloudflare/server/Stripe/SMTP tests, independent security review, load testing, and a backup restore drill. Those gates are listed in `PRODUCTION_CHECKLIST.md`.

## Commercial routes

Customer-facing:

```text
/portal
/portal/billing
/portal/licenses
/portal/downloads
/portal/support
```

Platform administration:

```text
/admin
/admin/organizations
/admin/licenses
/admin/releases
/admin/support
/admin/leads
```

Central installation endpoints:

```text
POST /api/v1/licenses/activate
POST /api/v1/licenses/refresh
GET  /api/v1/releases/latest
```
# redesigned-fortnight
