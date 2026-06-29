# Integrating Phase 5 with the existing SearchWeave OS repository

The commercial platform is deliberately separate from the operational SearchWeave database. Merge only the readiness/licensing client and the commercial service URLs into `/opt/searchweave-os`.

## 1. Back up first

```bash
cd /opt/searchweave-os
git status --short
git switch -c phase5-commercial-integration
cp -a api/src "api/src.backup.$(date +%Y%m%d-%H%M%S)"
cp -a web/src "web/src.backup.$(date +%Y%m%d-%H%M%S)"
```

## 2. Apply the readiness overlay

Review and adapt:

```text
integration/searchweave-readiness-overlay/api/src/platform/
integration/searchweave-readiness-overlay/web/src/features/readiness/
integration/searchweave-readiness-overlay/web/src/lib/apiFetch.ts
```

The overlay currently includes an environment-based integration provider. Replace it with a database-backed provider that queries the existing SearchWeave integration, domain, server, publishing, and workspace records.

## 3. Add commercial service configuration

```env
APP_VERSION=5.0.0
COMMERCIAL_LICENSE_URL=https://www.example.com/api/v1/licenses
SEARCHWEAVE_INSTALLATION_ID=<stable UUID>
SEARCHWEAVE_INSTALLATION_NAME=Production
SEARCHWEAVE_INSTALLATION_FINGERPRINT=<stable random secret>
LICENSE_AUTO_REFRESH=true
LICENSE_REFRESH_INTERVAL_HOURS=12
COMMERCIAL_RELEASE_URL=https://www.example.com/api/v1/releases
LICENSE_FILE=/app/data/license.json
LICENSE_PUBLIC_KEY=<public Ed25519 key only>
LICENSE_OFFLINE_GRACE_DAYS=10
```

Never copy the commercial private signing key into a customer installation.

## 4. Protect operational endpoints

Recommended minimum capability mapping:

| Operational endpoint | Required capabilities |
|---|---|
| Start crawl | `crawler` |
| Start competitor comparison | `crawler`, `competitorAnalysis`, `aiGeneration` |
| Generate niche-site plans | `competitorAnalysis`, `aiGeneration` |
| Sync Cloudflare | `cloudflare` |
| Assign domain | `domainManagement`, plus target capability |
| Deploy to server | `externalDeployment`, `domainManagement` |
| Publish content | `publishing` |
| Run backup | `backups` |
| Install update | `updates` |

## 5. Add database-aware checks

Each preflight must validate all of the following:

1. The local signed license is valid and includes the feature.
2. Organization/workspace permission is sufficient.
3. Required configuration exists in the current workspace.
4. Connected integration credentials can be decrypted.
5. The remote service or agent has a recent healthy check.
6. Quotas and AI budgets are not exceeded.
7. Required approval exists.
8. The operation is not already running or conflicting with another job.

## 6. Verify

```bash
npm --prefix api run build
npm --prefix web run build
sudo docker compose up -d --build --force-recreate api web
sudo docker compose ps
sudo docker compose logs --no-color --since=5m api web | tail -n 250
```

Then test every protected operation with:
- all configuration present,
- one configuration item missing,
- an excluded license entitlement,
- an expired license within grace,
- an expired license outside grace,
- an unhealthy integration,
- insufficient workspace permission.

## 7. Mount the license settings screen

Add `LicenseSettingsPanel` from the readiness overlay to `/app/settings/license`. This allows an administrator to paste the activation key from the customer portal and refresh entitlements without editing files manually.
