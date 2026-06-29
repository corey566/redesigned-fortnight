# Phase 5 implementation plan

## 5.1 — Product readiness

- Merge readiness and licensing overlay into SearchWeave OS.
- Replace environment checks with workspace-aware database checks.
- Repair all documentation routes and contextual help.
- Add route, link, empty-state, and browser-error tests.
- Complete audit logs, backup/restore, diagnostics, and update preflight.

## 5.2 — Commercial platform

Implemented in this package:

- Public marketing site
- Product, feature, pricing, security, contact, changelog, and status pages
- Customer organization registration and sessions
- Customer portal
- Platform-administrator operations portal
- Organization, lead, support, license, and release administration
- License creation and installation activation
- Signed offline entitlements
- Signed release metadata
- Stripe Checkout and customer billing portal integration
- Support ticket and lead APIs
- Non-empty documentation registry and deep links

## 5.3 — Self-hosted distribution

Foundations included:

- Docker builds
- Signed release and verification scripts
- Update manifest API
- Database migrations
- Backup timer
- Installation validation

Still required against the operational repository:

- Build a complete SearchWeave release artifact.
- Add an updater in the operational app.
- Add compatibility and database migration checks.
- Add a tested automatic service rollback.
- Publish artifacts to private object storage or registry.
- Implement offline enterprise release transfer where required.

## 5.4 — Billing and support

Included:
- Stripe Checkout
- Stripe customer portal
- subscription webhook synchronization
- customer support tickets
- sales lead capture

Before launch:
- configure products and prices,
- define tax and invoice policy,
- create customer emails,
- define support SLAs,
- add abuse and spam controls,
- test webhook replay and failure handling.

## 5.5 — Enterprise

Planned extension points:

- SSO/SAML/OIDC
- enforced MFA
- SCIM or directory synchronization
- private update channels
- organization data-retention controls
- compliance exports
- white-label settings
- highly available commercial API
- customer-specific signing or release policies
