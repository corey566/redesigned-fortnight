#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

: "${DATABASE_URL:?DATABASE_URL must point to an isolated test database}"
export NODE_ENV=development
export COMMERCIAL_API_BIND="${COMMERCIAL_API_BIND:-127.0.0.1}"
export COMMERCIAL_API_PORT="${COMMERCIAL_API_PORT:-54102}"
export API_PREFIX="${API_PREFIX:-api/v1}"
export CORS_ORIGINS="${CORS_ORIGINS:-http://localhost:4100}"
export COMMERCIAL_WEB_URL="${COMMERCIAL_WEB_URL:-http://localhost:4100}"
export REGISTRATION_ENABLED=true
export BOOTSTRAP_ADMIN_EMAIL="${BOOTSTRAP_ADMIN_EMAIL:-admin@searchweave.test}"
export BOOTSTRAP_ADMIN_PASSWORD="${BOOTSTRAP_ADMIN_PASSWORD:-Strong-E2E-Admin-Password-2026!}"
export BOOTSTRAP_ADMIN_NAME="${BOOTSTRAP_ADMIN_NAME:-E2E Administrator}"
export BOOTSTRAP_ORGANIZATION_NAME="${BOOTSTRAP_ORGANIZATION_NAME:-SearchWeave E2E}"
export BOOTSTRAP_ORGANIZATION_SLUG="${BOOTSTRAP_ORGANIZATION_SLUG:-searchweave-e2e}"
export APP_VERSION="${APP_VERSION:-5.0.0-e2e}"

KEY_FILE="$(mktemp)"
LOG_FILE="$(mktemp)"
cleanup() {
  [[ -n "${API_PID:-}" ]] && kill "$API_PID" >/dev/null 2>&1 || true
  rm -f "$KEY_FILE" "$LOG_FILE"
}
trap cleanup EXIT

node scripts/generate-license-keys.mjs > "$KEY_FILE"
set -a
# shellcheck disable=SC1090
source "$KEY_FILE"
set +a

node apps/commercial-api/dist/scripts/migrate.js
node apps/commercial-api/dist/scripts/seed.js
node apps/commercial-api/dist/main.js >"$LOG_FILE" 2>&1 &
API_PID=$!

BASE="http://${COMMERCIAL_API_BIND}:${COMMERCIAL_API_PORT}/${API_PREFIX}"
for _ in $(seq 1 80); do
  if curl -fsS "$BASE/health/ready" >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$API_PID" 2>/dev/null; then
    cat "$LOG_FILE" >&2
    exit 1
  fi
  sleep 0.25
done
curl -fsS "$BASE/health/ready" >/dev/null || { cat "$LOG_FILE" >&2; exit 1; }

API_BASE_URL="$BASE" E2E_ORIGIN="$CORS_ORIGINS" node scripts/api-e2e.mjs
