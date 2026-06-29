#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT="${ROOT:-/opt/searchweave-phase5-production}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR"

cd "$ROOT"
if [[ ! -f .env ]]; then
  echo "Missing $ROOT/.env" >&2
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

FILE="$BACKUP_DIR/commercial-${STAMP}.sql.gz"
docker compose exec -T postgres-commercial \
  pg_dump --format=plain --no-owner --no-acl \
  --username "$POSTGRES_USER" "$POSTGRES_DB" | gzip -9 > "$FILE"

sha256sum "$FILE" > "$FILE.sha256"
find "$BACKUP_DIR" -type f -mtime +"$RETENTION_DAYS" -delete
echo "Backup created: $FILE"
echo "Restore tests must be performed separately in an isolated environment."
