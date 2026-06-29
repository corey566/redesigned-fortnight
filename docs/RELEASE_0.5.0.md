# SearchWeave OS v0.5.0 — Installation Reliability Release

This release replaces the previous host-mutating installation workflow with a Docker-only deployment path.

## Key changes

- `validate-release.sh` is read-only and never runs `npm install` or `npm ci`.
- The API Dockerfile performs exactly one dependency installation, builds the application, then prunes development packages for runtime.
- The installer builds API and web sequentially to avoid multiple concurrent npm operations.
- `docker compose up` starts prebuilt images with `--no-build`.
- Local AI is disabled by default for the first installation and can be enabled later.
- The installer performs health checks and prints service logs on failure.
- Running the installer from `/opt/searchweave-os` no longer copies the source directory onto itself.

## Installation

```bash
sudo ./scripts/install.sh
```

Enable the bundled Ollama profile during installation only when the server has adequate resources:

```bash
sudo env INSTALL_LOCAL_AI=true ./scripts/install.sh
```

## Validation philosophy

Package validation checks source structure, shell syntax, migrations, template manifests, lockfile identity, Docker Compose rendering, and release hygiene. It does not mutate the host or download dependencies.

The actual production acceptance test is the Docker build performed by the installer:

1. Build API image.
2. Build web image.
3. Start PostgreSQL and Valkey.
4. Apply Prisma migrations.
5. Start API.
6. Start web.
7. Wait for both health checks.
8. Seed built-in documentation and templates.
