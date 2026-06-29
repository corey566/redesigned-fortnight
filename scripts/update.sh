#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="${SEARCHWEAVE_HOME:-/opt/searchweave-os}"
[[ $EUID -eq 0 ]] || { echo "Run with sudo: sudo ./scripts/update.sh"; exit 1; }
cd "$ROOT"

if docker compose ps --status running postgres 2>/dev/null | grep -q postgres; then
  "$ROOT/scripts/backup.sh" "$ROOT/backups/pre-update"
fi

export COMPOSE_PARALLEL_LIMIT=1
export DOCKER_BUILDKIT=1

docker compose pull postgres valkey
docker compose --progress=plain build api
docker compose --progress=plain build web
docker compose up -d --no-build --remove-orphans

for attempt in $(seq 1 90); do
  api_status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' searchweave-os-api-1 2>/dev/null || true)"
  web_status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' searchweave-os-web-1 2>/dev/null || true)"
  if [[ "$api_status" == "healthy" && "$web_status" == "healthy" ]]; then
    docker compose exec -T api npm run prisma:seed
    docker compose ps
    exit 0
  fi
  sleep 4
done

echo "Updated services did not become healthy." >&2
docker compose logs --tail=200 api web postgres valkey >&2 || true
exit 1
