#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 /path/to/commercial-YYYYMMDDTHHMMSSZ.sql.gz" >&2
  exit 2
fi

BACKUP="$(realpath "$1")"
CHECKSUM_FILE="${BACKUP}.sha256"
[[ -f "$BACKUP" ]] || { echo "Backup not found: $BACKUP" >&2; exit 1; }
[[ -f "$CHECKSUM_FILE" ]] || { echo "Checksum not found: $CHECKSUM_FILE" >&2; exit 1; }
command -v docker >/dev/null || { echo "Docker is required." >&2; exit 1; }
command -v gunzip >/dev/null || { echo "gunzip is required." >&2; exit 1; }

(
  cd "$(dirname "$BACKUP")"
  sha256sum --check "$(basename "$CHECKSUM_FILE")"
)

SUFFIX="$(date +%s)-$RANDOM"
CONTAINER="searchweave-restore-test-${SUFFIX}"
VOLUME="searchweave-restore-test-${SUFFIX}"
PASSWORD="restore-${SUFFIX}-$(openssl rand -hex 12)"

cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  docker volume rm "$VOLUME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker volume create "$VOLUME" >/dev/null
docker run -d --name "$CONTAINER" \
  -e POSTGRES_DB=restore_test \
  -e POSTGRES_USER=restore_test \
  -e POSTGRES_PASSWORD="$PASSWORD" \
  -v "$VOLUME:/var/lib/postgresql/data" \
  postgres:17-alpine >/dev/null

for _ in $(seq 1 60); do
  if docker exec "$CONTAINER" pg_isready -U restore_test -d restore_test >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

docker exec "$CONTAINER" pg_isready -U restore_test -d restore_test >/dev/null
gunzip -c "$BACKUP" | docker exec -i "$CONTAINER" \
  psql --set=ON_ERROR_STOP=1 -U restore_test -d restore_test >/dev/null

docker exec "$CONTAINER" psql --set=ON_ERROR_STOP=1 -U restore_test -d restore_test -Atc \
  'SELECT COUNT(*) FROM "_commercial_migrations";' >/dev/null
docker exec "$CONTAINER" psql --set=ON_ERROR_STOP=1 -U restore_test -d restore_test -Atc \
  'SELECT COUNT(*) FROM "Organization";' >/dev/null
docker exec "$CONTAINER" psql --set=ON_ERROR_STOP=1 -U restore_test -d restore_test -Atc \
  'SELECT COUNT(*) FROM "License";' >/dev/null

echo "Restore test passed in isolated container $CONTAINER. Temporary resources will now be removed."
