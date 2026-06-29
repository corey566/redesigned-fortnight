#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

WEB_PORT="${WEB_PORT:-3000}"
API_PORT="${API_PORT:-8080}"

printf 'Container status:\n'
docker compose ps

printf '\nChecking API health...\n'
curl -fsS "http://127.0.0.1:${API_PORT}/api/v1/health" >/dev/null
printf 'API health OK\n'

printf '\nChecking web health...\n'
curl -fsS "http://127.0.0.1:${WEB_PORT}/healthz" >/dev/null
printf 'Web health OK\n'

printf '\nChecking onboarding route...\n'
curl -fsS "http://127.0.0.1:${WEB_PORT}/" | grep -qi 'SearchWeave OS'
printf 'Onboarding shell reachable\n'
