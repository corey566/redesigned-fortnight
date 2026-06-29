# SearchWeave OS v0.4.2

This maintenance release repairs the Prisma-generated TypeScript errors discovered during the first complete API Docker build of v0.4.1.

## Corrected

- Normalized application objects before writing them into Prisma `Json` fields.
- Prevented ambiguous top-level `null` writes to optional JSON columns by omitting absent values.
- Corrected JSON writes for audit logs, content revisions, deployment snapshots, experiments, server metrics, integration configuration, Strapi records, job payloads, and onboarding state.
- Validated content status filters before sending them to Prisma.
- Preserved literal command and deployment statuses so generated Prisma enum types remain narrow.
- Strengthened the validation declaration used when Prisma's binary host is unavailable.
- Added `validate:production`, which runs the same Prisma generation and Nest compilation used by the API Docker image.
- Added BuildKit npm cache mounts to reduce repeated dependency downloads during Docker rebuilds.

## Database impact

No new database migration is required. This release changes TypeScript input handling and build validation only.

## Upgrade from v0.4.1

Back up `.env`, replace the source tree, restore `.env`, then run:

```bash
cd /opt/searchweave-os
./scripts/validate-release.sh
sudo docker compose build --progress=plain api
sudo docker compose build --progress=plain web
sudo docker compose up -d --no-build
sudo docker compose ps
sudo docker compose logs --tail=200 api
```

Do not use `docker compose down -v`; that would remove persistent volumes.
