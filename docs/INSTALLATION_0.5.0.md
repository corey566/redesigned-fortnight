# SearchWeave OS v0.5.0 Installation

## Requirements

- Ubuntu Server 24.04 LTS or a comparable Linux distribution
- Docker Engine
- Docker Compose plugin
- OpenSSL
- 8 CPU cores recommended
- 16 GB RAM minimum; 32 GB recommended
- 150 GB free SSD space

Node.js and npm are not required on the host.

## Install

```bash
unzip searchweave-os-v0.5.0.zip
cd searchweave-os-v0.5.0
sudo ./scripts/install.sh
```

The installer:

1. Copies the release to `/opt/searchweave-os` when necessary.
2. Generates application secrets.
3. Pulls PostgreSQL and Valkey images.
4. Builds the API image.
5. Builds the web image.
6. Starts prebuilt images without rebuilding.
7. Waits for API and web health checks.
8. Applies migrations through API startup.
9. Seeds templates and Help documentation.

## Local AI

Local AI is disabled by default for the first installation. Enable it explicitly:

```bash
sudo env INSTALL_LOCAL_AI=true ./scripts/install.sh
```

Or enable it after the base application is healthy:

```bash
cd /opt/searchweave-os
sudo docker compose --profile ai up -d ollama
sudo docker compose --profile ai exec ollama ollama pull qwen3:8b
sudo docker compose --profile ai exec ollama ollama pull embeddinggemma
```

## Validate the package without installing dependencies

```bash
./scripts/validate-release.sh
```

## Smoke test an installed stack

```bash
sudo ./scripts/smoke-test.sh
```

## Do not delete volumes during normal upgrades

Never use `docker compose down -v` unless you intentionally want to delete persistent PostgreSQL, Valkey and model data.
