# SearchWeave OS v0.5.0 Build Validation

## Completed in the release environment

- Package and lockfile identity validation
- Private registry URL scan across all lockfiles
- Shell script syntax validation
- Prisma schema structural validation
- Migration and pgvector checks
- Six template manifest and YAML checks
- API TypeScript source validation
- NestJS build validation against the repaired source
- Remote-agent fresh dependency installation and production build
- Web fresh dependency installation, type-check and production build
- Archive hygiene checks

Fresh dependency timings after replacing private registry URLs:

- Remote agent: under 1 second
- Web: approximately 4 seconds
- API packages with Prisma post-install generation deferred: approximately 26 seconds

## Docker installation changes

- No host-side npm installation is required.
- The validator never installs dependencies.
- API and web images are built sequentially.
- The API Dockerfile performs one `npm ci` only.
- Prisma post-install generation is skipped during dependency installation and run once during the explicit production build.
- Runtime dependencies are produced with `npm prune --omit=dev` instead of a second installation.
- Compose starts with `--no-build` after both images exist.
- Local AI is disabled by default for the first installation.

## Environment limitation

The release environment could not resolve `binaries.prisma.sh`, so it could not execute the final Prisma engine download. The Prisma schema and NestJS source were validated, and the target-server installer performs the definitive production build. A failed API image build prevents startup and produces explicit logs.
