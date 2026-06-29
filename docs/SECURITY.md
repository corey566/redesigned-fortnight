# Security Model — Phase 3

## Implemented controls

- Argon2 password hashing and JWT authentication
- workspace membership isolation
- request DTO validation and unknown-field rejection
- configurable production CORS allowlist
- Helmet headers and API rate limiting
- AES-256-GCM encryption for provider credentials
- hashed, expiring and one-time OAuth state
- mutation audit records without request-body secrets
- private PostgreSQL, Valkey and Ollama networks
- crawler/verifier restriction to registered workspace hosts
- crawl time, response-size and page-count limits
- robots.txt compliance and request throttling
- remote-agent token hashing and per-server HMAC secrets
- signed and expiring remote command envelopes
- command-specific Zod payload validation
- fixed remote command allowlist; no arbitrary shell endpoint
- managed-root path confinement and per-file checksums
- staged deployment, local container health checks and rollback
- autonomy policy, approvals and global emergency pause
- same-host URL validation for IndexNow
- media licence/provenance records and restricted-topic checks
- grounded content quality gate before publishing

## Remote agent warning

Remote agents control Docker on their host. Treat agent tokens and command secrets as privileged credentials. Use a dedicated server where possible, restrict network access, rotate credentials after suspected exposure and review the agent audit trail.

A containerized agent requires access to `/var/run/docker.sock`; possession of that socket is effectively host-level Docker control. The systemd installation is the primary supported production path.

## External credential scopes

Use the narrowest possible permissions:

- Google: required Search Console and read-only Analytics scopes
- Cloudflare: selected-zone read, DNS edit and only required HTTPS settings
- Strapi: dedicated token restricted to mapped content and media operations
- Bing: dedicated Webmaster credential
- Pexels/Unsplash: separate application credentials

## Production checklist

- terminate TLS at a trusted reverse proxy
- disable or rotate the bootstrap token after owner creation
- keep `.env` mode `0600`
- keep Swagger private or authenticated
- configure MFA before broad multi-user use
- review workspace memberships regularly; domain, server and deployment mutations are restricted to owner/administrator roles
- pin reviewed container image versions or digests
- scan dependencies and images on each release
- keep encrypted off-server backups
- do not expose Ollama, PostgreSQL, Valkey or the Docker socket publicly
- review crawler permissions and legal/robots requirements for each target

## Known validation boundary

This build environment could not download Prisma's production engine, start Docker or use customer credentials. Production image generation, migrations and live connector tests must be performed on the target server before enabling autonomous actions.
