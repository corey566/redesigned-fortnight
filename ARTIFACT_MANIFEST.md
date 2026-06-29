# Phase 5 V1 Artifact Manifest

This source release contains:

- `apps/commercial-web` — public marketing website, documentation, customer portal, and platform administration UI
- `apps/commercial-api` — authentication, organizations, billing, licensing, releases, support, leads, health, audit, and PostgreSQL migrations
- `packages/contracts` — shared commercial contracts
- `integration/searchweave-readiness-overlay` — operational SearchWeave preflight, guided configuration, local entitlement verification, and central activation/refresh client
- `scripts` — installation, environment validation, backups, release signing, database contracts, HTTP smoke tests, and integration tests
- `tests` — Playwright marketing, documentation, and screenshot specifications
- `docker-compose.yml` and Dockerfiles — commercial deployment services
- `README.md`, `DEPLOYMENT.md`, `ARCHITECTURE.md`, `TEST_REPORT.md`, and `PRODUCTION_CHECKLIST.md`

Generated build output, dependency folders, private environment files, signing keys, test databases, screenshots, and caches are intentionally excluded from the archive.
