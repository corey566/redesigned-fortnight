# SearchWeave OS v0.4.1

This maintenance release repairs the production Docker installation path discovered during the first real target-server build.

## Corrected

- Repaired eight invalid Prisma reverse relations that blocked `prisma generate` with error `P1012`.
- Added distinct `InternalLinkSource` and `InternalLinkTarget` reverse collections on `ContentItem`.
- Removed invalid relation collections from `Opportunity` where no foreign-key field existed.
- Removed the invalid `ContentItem.siteVerifications` collection because `SiteVerification` belongs to a site, not a content item.
- Added OpenSSL and CA certificates to both API Docker stages for reliable Prisma engine detection.
- Fixed `install.sh` when the source is already located at `/opt/searchweave-os`.
- Fixed release validation for installed trees containing a runtime `.env` file.
- Added automatic dependency installation when validation tooling is missing.

## Database impact

No new migration is required. The relation repair corrects Prisma schema metadata and matches the foreign keys already created by the Phase 3 migration.

## Upgrade from v0.4.0

Back up the current `.env`, replace the source with v0.4.1, restore `.env`, then run:

```bash
cd /opt/searchweave-os
docker compose down
docker compose build --no-cache api web
docker compose up -d
docker compose ps
```
