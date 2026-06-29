#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TEMP_ENV=""
cleanup() {
  if [[ -n "$TEMP_ENV" && -f "$TEMP_ENV" ]]; then rm -f "$TEMP_ENV"; fi
  return 0
}
trap cleanup EXIT

printf '\n[1/7] Shell and seed syntax\n'
for script in "$ROOT"/scripts/*.sh; do bash -n "$script"; done
node --check "$ROOT/api/prisma/seed.mjs"

printf '\n[2/7] Structure, migrations, templates and YAML\n'
python3 "$ROOT/scripts/validate_structure.py"

printf '\n[3/7] Package and lockfile identity\n'
node - "$ROOT" <<'NODE'
const root = process.argv[2];
for (const part of ['api', 'remote-agent', 'web']) {
  const pkg = require(`${root}/${part}/package.json`);
  const lock = require(`${root}/${part}/package-lock.json`);
  if (pkg.name !== lock.name || pkg.version !== lock.version) {
    throw new Error(`${part} package-lock identity does not match package.json`);
  }
  if (pkg.version !== '0.5.0') throw new Error(`${part} must be version 0.5.0`);
}
NODE

for lock in "$ROOT"/*/package-lock.json; do
  if grep -Eq 'internal\.api\.openai\.org|artifactory/api/npm/npm-public' "$lock"; then
    echo "Private registry URL found in $lock" >&2
    exit 1
  fi
done

printf '\n[4/7] Docker Compose rendering\n'
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  if [[ ! -f "$ROOT/.env" ]]; then
    TEMP_ENV="$ROOT/.env.validation"
    cp "$ROOT/.env.example" "$TEMP_ENV"
    (cd "$ROOT" && docker compose --env-file "$TEMP_ENV" config >/dev/null)
  else
    (cd "$ROOT" && docker compose config >/dev/null)
  fi
  for file in "$ROOT"/templates/*/docker-compose.yml; do
    docker compose -f "$file" config >/dev/null
  done
else
  echo 'Docker Compose unavailable; static YAML validation already passed.'
fi

printf '\n[5/7] Dockerfile installation-flow checks\n'
api_ci_count="$(grep -Ec 'npm ci([[:space:]]|$)' "$ROOT/api/Dockerfile" || true)"
[[ "$api_ci_count" -eq 1 ]] || { echo "API Dockerfile must contain exactly one npm ci; found $api_ci_count"; exit 1; }
grep -q 'npm prune --omit=dev' "$ROOT/api/Dockerfile"
! grep -q 'Installing .* validation dependencies' "$ROOT/scripts/validate-release.sh"

printf '\n[6/7] Optional local source checks\n'
for part in api remote-agent web; do
  if [[ -x "$ROOT/$part/node_modules/.bin/tsc" ]]; then
    case "$part" in
      api) (cd "$ROOT/api" && npm run validate:source) ;;
      remote-agent) (cd "$ROOT/remote-agent" && npm run build) ;;
      web) (cd "$ROOT/web" && npm run typecheck && npm run build) ;;
    esac
  else
    echo "Skipping $part local compilation: node_modules is not installed (this validator never installs dependencies)."
  fi
done

printf '\n[7/7] Sensitive-file and release hygiene check\n'
! find "$ROOT" -path '*/node_modules' -prune -o -path '*/dist' -prune -o -type f \
  \( -name '*.pem' -o -name '*.key' -o -name '.env' \) -print | grep -q .

printf '\nSearchWeave OS v0.5.0 package validation completed successfully.\n'
