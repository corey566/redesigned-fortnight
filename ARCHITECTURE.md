# Architecture

```text
Visitors and customers
        |
        v
Commercial Web (Next.js)
  marketing · docs · customer portal · platform admin
        |
        v
Commercial API (NestJS)
  auth · organizations · licensing · billing · releases · leads · support
        |
        v
Commercial PostgreSQL
  checksum-tracked SQL migrations

Self-hosted SearchWeave installation
        |
        +---- activation / heartbeat / update checks ----> Commercial API
        |
        +---- verifies signed Ed25519 licenses locally
        |
        +---- controls Cloudflare, domains, servers, crawler, AI,
              niche planning, publishing, and maintenance
```

## Data boundary

The commercial database is separate from each customer's operational SearchWeave database. Customer SEO data, Cloudflare credentials, server credentials, generated content, and deployment state remain in the customer installation unless a separate managed-service agreement says otherwise.

## Trust boundary

- Only the commercial service stores private license and release signing keys.
- Customer installations receive public verification keys and signed entitlement/release documents.
- Activation keys are hashed for lookup and encrypted for authorized portal recovery.
- Browser sessions use HTTP-only cookies, trusted-origin enforcement, role checks, and organization-scoped database queries.
- The bundled reverse proxy is the only trusted proxy hop for client IP attribution.
- Direct API/web/PostgreSQL ports bind to loopback in the supplied Compose configuration.
