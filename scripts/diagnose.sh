#!/usr/bin/env bash
set -u
ROOT="${SEARCHWEAVE_HOME:-${SEO_AUTOPILOT_HOME:-/opt/searchweave-os}}"
cd "$ROOT" || exit 1
if [[ -f .env ]]; then set -a; source .env; set +a; fi

echo '=== Docker ==='; docker version --format '{{.Server.Version}}' 2>/dev/null || true
echo '=== Compose ==='; docker compose version || true
echo '=== Services ==='; docker compose --profile ai ps || true
echo '=== Disk ==='; df -h . || true
echo '=== Memory ==='; free -h || true
echo '=== Web health ==='; curl -fsS "http://127.0.0.1:${WEB_PORT:-3000}/healthz" || true
echo; echo '=== API health through web proxy ==='; curl -fsS "http://127.0.0.1:${WEB_PORT:-3000}/api/v1/health" || true
echo; echo '=== Setup status ==='; curl -fsS "http://127.0.0.1:${WEB_PORT:-3000}/api/v1/setup/status" || true
echo; echo '=== Migration status ==='; docker compose exec -T api npx prisma migrate status 2>&1 || true
echo; echo '=== pgvector ==='; docker compose exec -T postgres psql -U "${POSTGRES_USER:-seo}" -d "${POSTGRES_DB:-seo_autopilot}" -Atc "SELECT extversion FROM pg_extension WHERE extname='vector'" 2>&1 || true
echo; echo '=== Local AI models ==='; docker compose --profile ai exec -T ollama ollama list 2>&1 || true
echo; echo '=== Recent service logs ==='; docker compose logs --tail=80 api web 2>&1 | sed -E 's/(JWT_SECRET|ENCRYPTION_KEY|PASSWORD|TOKEN|API_KEY|CLIENT_SECRET)=[^ ]+/\1=[REDACTED]/g'
