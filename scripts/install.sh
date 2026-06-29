#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="${ROOT:-/opt/searchweave-phase5-production}"

if [[ $EUID -ne 0 ]]; then
  echo "Run this installer with sudo." >&2
  exit 1
fi

for command in docker openssl node; do
  command -v "$command" >/dev/null || {
    echo "Missing required command: $command" >&2
    exit 1
  }
done

if ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose v2 is required." >&2
  exit 1
fi

mkdir -p "$ROOT"
if [[ "$(pwd)" != "$ROOT" ]]; then
  cp -a . "$ROOT/"
fi
cd "$ROOT"

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created $ROOT/.env"
  echo "Edit every placeholder and add signing keys before starting services."
  exit 2
fi

node scripts/check-env.mjs .env
node scripts/validate-docs.mjs
node scripts/validate-database-contract.mjs
docker compose config >/dev/null

docker compose build
docker compose up -d
docker compose ps

echo "SearchWeave Phase 5 services started."
echo "Review health logs and complete the production checklist before exposing the service publicly."
