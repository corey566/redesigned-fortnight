# SearchWeave Phase 5 V1 Validation Report

Release: `5.0.0`

## Validated successfully

- Commercial API TypeScript production build
- Commercial web Next.js production build
- Contracts package TypeScript validation
- SearchWeave readiness overlay API and React TypeScript validation
- 32 manifest-driven documentation pages checked for empty content and duplicate slugs
- 56 rendered public, portal, administration, legal, and documentation routes
- 58 discovered internal links checked over HTTP
- Two PostgreSQL migrations and 19 required database schema contracts
- Dependency audit with zero known production vulnerabilities at packaging time
- Shell script syntax, JSON parsing, and Docker Compose YAML structure
- Ed25519 commercial license signing and verification after JSON transport
- Ed25519 release-manifest signing and verification
- Encrypted activation-key storage and authorized key presentation
- Stripe webhook signature verification using a locally signed test event
- Stripe webhook idempotency
- Stripe subscription-to-plan entitlement synchronization
- Customer registration, login, authenticated session, logout, and session invalidation
- Public lead capture
- Customer billing summary
- License activation, refresh, deactivation, and rejected refresh after deactivation
- Support ticket creation
- Signed release creation and latest-release lookup
- SearchWeave overlay activation against a central license endpoint
- Atomic local license-file persistence with owner-only permissions on Unix
- Overlay entitlement acceptance and missing-feature denial

## Repeat the complete validation

```bash
npm ci
npm run test:phase5
npm audit --omit=dev
npm run db:contract
```

## External services requiring production credentials

The package cannot make a real paid Stripe transaction without the owner's Stripe account and price IDs. The Stripe webhook and entitlement path is tested with Stripe's signing implementation and a local signed event. Before launch, perform one Stripe test-mode Checkout purchase and one Billing Portal session using the production deployment URLs.

SMTP delivery also requires the owner's SMTP provider credentials. Until configured, `MAIL_MODE=console` keeps outbound messages in application logs for development.

## Environment limitations during this build

Browser-driven Playwright tests and screenshot specifications are included. The managed Chromium available in the build environment blocked loopback navigation by organization policy, so the final browser run could not be completed there. The production Next.js server was instead validated through the HTTP route and internal-link smoke suite. Run `npx playwright test` in the deployment CI environment where Chromium is allowed.

Docker was not available inside the artifact-building runtime. `docker-compose.yml`, Dockerfiles, health checks, migration commands, shell syntax, and YAML structure were validated, but a final `docker compose up -d --build` must be performed on the target server before public launch.

## Release statement

The included automated checks passed for the code paths listed above. No software can honestly be guaranteed free of every defect under all infrastructure, network, browser, Stripe-account, and customer-data conditions. Use the included production checklist, staging deployment, backups, and rollback procedure before exposing the service publicly.
