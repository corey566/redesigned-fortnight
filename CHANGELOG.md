# Changelog

## 0.5.0

- Replaced mutating validation with read-only package validation.
- Reduced the API image to one npm dependency installation.
- Made Docker builds sequential and startup build-free.
- Disabled local AI by default during initial installation.
- Added health-gated installation and a smoke-test script.

## 0.5.0 — Prisma production build repair

- Fixed all 20 Prisma-generated TypeScript errors found by the real API Docker build.
- Added JSON-safe serialization for audit, content, deployments, experiments, infrastructure, integrations, Strapi, jobs and onboarding writes.
- Added runtime validation for content-status filters instead of passing arbitrary strings to Prisma enums.
- Corrected command and deployment status inference in remote-agent completion handling.
- Added a stronger Prisma validation shim so JSON and enum contract regressions are detected before Docker builds.
- Added a mandatory production Prisma/Nest validation step to the release validator.
- Added BuildKit npm cache mounts and non-interactive npm options to reduce repeated Docker build time.

## 0.4.1 — Docker installation repair

- Fixed all eight invalid Prisma relation definitions that blocked `prisma generate`.
- Added explicit source/target reverse relations for internal-link suggestions.
- Removed invalid Opportunity and ContentItem relation collections with no database foreign key.
- Added OpenSSL and CA certificates to API build and runtime images.
- Fixed installation when the source already resides in `/opt/searchweave-os`.
- Allowed release validation to run against an installed tree containing the runtime `.env`.
- Added automatic installation of missing validation dependencies.

## 0.4.1 — SearchWeave OS Product Interface

### Added

- SearchWeave OS product identity and author attribution
- responsive React application shell for desktop, tablet and mobile
- strict semantic light, dark and system themes
- owner bootstrap, login and workspace switching
- visual resumable onboarding and Initial Analysis launch
- command-centre dashboard using live backend metrics
- Main Site, Competitors, Opportunities and Content interfaces
- content revision apply/publish controls with quality-gate visibility
- niche-site planning, template selection and deployment launch UI
- semantic Research screen
- live Automation jobs and approval management
- Infrastructure server controls, snapshots, rollback and removal
- Search Console, Analytics, Bing, Cloudflare and IndexNow management UI
- AI-provider settings and embedded workspace-aware chat agent
- System Health and searchable Help centre
- Nginx SPA container with private API proxy
- phase-aware installer, updater, backup and diagnostic scripts
- workspace listing endpoint for authenticated frontend discovery
- template-listing endpoint for site deployment UI
- workspace-role enforcement for administrative settings and approvals
- site-filtered rendered-page checks

### Fixed

- invalid Cloudflare `name` connection payload replaced with `zoneName`
- invalid Bing `name` connection payload replaced with `siteUrl`
- approval payloads aligned with backend action schema
- Help page aligned with persisted `bodyMarkdown`
- Search Console metric dimensions aligned with backend records
- Strapi content metadata and revision shapes aligned with the API
- remote infrastructure commands now use each server’s managed root
- product crawler and verifier user agents updated to SearchWeave v0.4

### Operational notes

- external connector acceptance still requires user-owned credentials
- local AI speed and quality depend on selected models and hardware
- browser and Docker acceptance must be repeated on the target server