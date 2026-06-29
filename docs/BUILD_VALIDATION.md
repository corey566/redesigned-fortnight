# Build Validation

Run from the release root:

```bash
./scripts/validate-release.sh
```

The validator checks:

1. API strict source-contract validation followed by real Prisma generation and Nest production compilation
2. Remote-agent production compilation
3. Web TypeScript validation and Vite production build
4. shell and seed syntax
5. Prisma schema, migrations and template structure
6. package name/version consistency
7. dependency audits using high/critical release thresholds
8. Docker Compose rendering when a Docker daemon is available
9. generated web artifacts and Nginx SPA/API rules
10. accidental secret and private-environment files

`SKIP_PRISMA_PRODUCTION_BUILD=true` exists only for constrained packaging environments that cannot reach Prisma’s binary host. Do not use that override for target-server acceptance.

## Installed-system acceptance

```bash
cd /opt/searchweave-os
docker compose build --pull
docker compose up -d
docker compose exec -T api npx prisma migrate status
docker compose exec -T api npm run prisma:seed
./scripts/diagnose.sh
```

Then complete the onboarding connection tests for Strapi, AI, Google, Cloudflare, Bing and each remote agent before selecting Autonomous mode.

## Reliability statement

The release is designed to fail visibly and recoverably through health checks, retries, approvals, snapshots and rollback. No responsible software release can promise that every hardware, DNS, network, CMS or external-API combination is defect-free. Keep backups, use scoped credentials and validate the target environment before production automation.
