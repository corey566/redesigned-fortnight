# SearchWeave Phase 5 V1 — License, Readiness, and Guided Configuration

This package adds a preflight layer that prevents features from failing mysteriously when required configuration or license entitlements are missing.

## What it provides

- Signed offline license verification using Ed25519
- License states: disabled, missing, invalid, active, grace, expired
- Feature entitlement checks
- Capability readiness registry
- Configuration checks for crawler, AI, Cloudflare, domains, external servers, publishing, Google Search Console, backups, and updates
- NestJS `@RequiresCapabilities()` decorator
- Global capability guard returning HTTP 428 with guided remediation
- Readiness API endpoints
- React readiness provider
- Global setup-required dialog
- Dashboard readiness banner
- API wrapper that automatically opens setup guidance when a request returns HTTP 428
- Documentation and settings deep links

## Important

The included integration provider checks environment variables so the package compiles without depending on your current Prisma schema.

When SearchWeave's Cloudflare, server, Google, and publishing connections are stored in the database, replace `EnvironmentIntegrationStatusProvider` with a provider that queries those existing records.

## Backend installation

Copy:

```text
api/src/platform/license/*
api/src/platform/readiness/*
```

Then import `LicenseModule` and `ReadinessModule` into `api/src/app.module.ts`.

Example:

```ts
import { LicenseModule } from "./platform/license/license.module";
import { ReadinessModule } from "./platform/readiness/readiness.module";

@Module({
  imports: [
    LicenseModule,
    ReadinessModule,
  ],
})
export class AppModule {}
```

The readiness module registers a global capability guard. Routes without `@RequiresCapabilities()` continue to work normally.

Protect a feature:

```ts
@Post("crawl")
@RequiresCapabilities("crawler")
startCrawl() {
  // Existing crawler logic
}
```

Multiple requirements:

```ts
@Post("deploy")
@RequiresCapabilities("externalDeployment", "domainManagement")
deploySite() {
  // Existing deployment logic
}
```

## Frontend installation

Copy:

```text
web/src/features/readiness/*
web/src/lib/apiFetch.ts
```

Wrap the authenticated application:

```tsx
import { ReadinessProvider } from "./features/readiness/ReadinessProvider";
import { ReadinessBanner } from "./features/readiness/ReadinessBanner";

export default function App() {
  return (
    <ReadinessProvider>
      <ReadinessBanner />
      {/* existing router/layout */}
    </ReadinessProvider>
  );
}
```

Use the included `apiFetch` wrapper for feature requests. When the API returns HTTP 428, the setup dialog opens automatically.

```ts
import { apiFetch } from "@/lib/apiFetch";

await apiFetch("/api/v1/crawler/runs", {
  method: "POST",
  body: JSON.stringify(payload),
});
```

## Environment configuration

Add these names to `.env.example`:

```env
APP_VERSION=5.0.0-v1
LICENSE_ENFORCEMENT=false
LICENSE_FILE=/app/data/license.json
LICENSE_PUBLIC_KEY=
LICENSE_OFFLINE_GRACE_DAYS=10

# Optional V1 integration checks
CLOUDFLARE_API_TOKEN=
EXTERNAL_SERVER_AGENT_URL=
EXTERNAL_SERVER_AGENT_TOKEN=
PUBLISHING_ENABLED=false
BACKUP_STORAGE_URL=
UPDATE_CHANNEL=stable
```

For local development, keep:

```env
LICENSE_ENFORCEMENT=false
```

For commercial production installations, set:

```env
LICENSE_ENFORCEMENT=true
```

and mount the signed license document at `/app/data/license.json`.

## License document format

```json
{
  "payload": {
    "licenseId": "lic_example",
    "customerName": "Example Customer",
    "product": "SearchWeave",
    "edition": "agency",
    "features": [
      "crawler",
      "ai",
      "cloudflare",
      "domains",
      "externalDeployment",
      "publishing",
      "backups",
      "updates"
    ],
    "limits": {
      "workspaces": 10,
      "domains": 100,
      "servers": 20,
      "nicheSites": 250
    },
    "issuedAt": "2026-06-29T00:00:00.000Z",
    "expiresAt": "2027-06-29T00:00:00.000Z",
    "installationId": "installation_uuid"
  },
  "signature": "BASE64_ED25519_SIGNATURE"
}
```

The signature covers canonical JSON of the `payload` object only.

## API endpoints

```text
GET  /api/v1/system/license
GET  /api/v1/system/readiness
GET  /api/v1/system/readiness/capabilities/:key
POST /api/v1/system/readiness/preflight
```

Example preflight request:

```json
{
  "capabilities": ["crawler", "aiGeneration"]
}
```

## Recommended first protected functions

- Start crawler
- Start competitor analysis
- Generate content
- Publish content
- Connect or synchronize Cloudflare
- Assign domains
- Deploy to external server
- Create or update Cloudflare Tunnel
- Run backups
- Install updates

## HTTP 428 response example

```json
{
  "statusCode": 428,
  "code": "CAPABILITY_NOT_READY",
  "message": "Crawler is not ready",
  "capability": {
    "key": "crawler",
    "status": "needs_configuration",
    "missing": [
      {
        "key": "crawlerUserAgent",
        "label": "Crawler user agent",
        "reason": "CRAWLER_USER_AGENT has not been configured.",
        "settingsRoute": "/app/settings/crawler",
        "docsRoute": "/docs/crawler/configuration"
      }
    ]
  }
}
```

The frontend dialog uses those routes to take the user directly to the correct setup screen.

## Central commercial activation

The V1 overlay now activates and refreshes directly against the Phase 5 commercial license server. Configure:

```env
LICENSE_ENFORCEMENT=true
LICENSE_FILE=/app/data/license.json
LICENSE_PUBLIC_KEY=<commercial Ed25519 public key>
COMMERCIAL_LICENSE_URL=https://commercial.example.com/api/v1/licenses
SEARCHWEAVE_INSTALLATION_ID=<stable UUID generated during installation>
SEARCHWEAVE_INSTALLATION_NAME=Customer Production
SEARCHWEAVE_INSTALLATION_FINGERPRINT=<stable random installation secret>
LICENSE_AUTO_REFRESH=true
LICENSE_REFRESH_INTERVAL_HOURS=12
LICENSE_SERVER_TIMEOUT_MS=15000
```

Never place `LICENSE_PRIVATE_KEY` in a customer installation. The commercial server signs entitlements; SearchWeave receives only the public verification key.

Mount `LicenseSettingsPanel` at `/app/settings/license`. It calls:

```text
GET  /api/v1/system/license
POST /api/v1/system/license/activate
POST /api/v1/system/license/refresh
```

The local license is verified before being written atomically with owner-only file permissions. A failed refresh preserves the last valid signed document and the server-provided offline grace period.
