#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import stat
import sys
from pathlib import Path

try:
    import yaml
except ImportError as exc:
    raise SystemExit('PyYAML is required for release YAML validation') from exc

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []


def check(condition: bool, message: str) -> None:
    if not condition:
        errors.append(message)


def read(relative: str) -> str:
    path = ROOT / relative
    check(path.is_file(), f'missing file: {relative}')
    return path.read_text(encoding='utf-8') if path.is_file() else ''

# Package and source structure.
for relative in [
    'README.md', 'CHANGELOG.md', '.env.example', 'docker-compose.yml',
    'api/package.json', 'api/prisma/schema.prisma', 'api/prisma/seed.mjs',
    'remote-agent/package.json', 'remote-agent/src/index.ts',
    'web/package.json', 'web/src/main.tsx', 'web/src/app/app.tsx', 'web/nginx.conf',
    'docs/PHASE3.md', 'docs/PHASE4.md', 'docs/ONBOARDING.md', 'docs/SEMANTIC_MEMORY.md',
    'docs/MEDIA_AND_PROVENANCE.md', 'docs/DEPLOYMENT_AND_ROLLBACK.md',
]:
    read(relative)

api_package = json.loads(read('api/package.json'))
agent_package = json.loads(read('remote-agent/package.json'))
web_package = json.loads(read('web/package.json'))
check(api_package.get('version') == '0.5.0', 'API package version must be 0.5.0')
check(agent_package.get('version') == '0.5.0', 'remote-agent package version must be 0.5.0')
check(web_package.get('version') == '0.5.0', 'web package version must be 0.5.0')

schema = read('api/prisma/schema.prisma')
models = re.findall(r'^model\s+(\w+)', schema, re.MULTILINE)
enums = re.findall(r'^enum\s+(\w+)', schema, re.MULTILINE)
check(len(models) == 43, f'expected 43 Prisma models, found {len(models)}')
check(len(enums) == 19, f'expected 19 Prisma enums, found {len(enums)}')

# Prisma relation invariants repaired in v0.4.1 and JSON write contracts hardened in v0.4.2.
check('internalLinkSuggestionsAsSource InternalLinkSuggestion[] @relation("InternalLinkSource")' in schema, 'ContentItem must expose the InternalLinkSource reverse relation')
check('internalLinkSuggestionsAsTarget InternalLinkSuggestion[] @relation("InternalLinkTarget")' in schema, 'ContentItem must expose the InternalLinkTarget reverse relation')
content_block = schema.split('model ContentItem {', 1)[1].split('\n}', 1)[0]
opportunity_block = schema.split('model Opportunity {', 1)[1].split('\n}', 1)[0]
check('siteVerifications SiteVerification[]' not in content_block, 'ContentItem must not declare SiteVerification without a contentItem foreign key')
for invalid in ['imageRequests ImageRequest[]', 'internalLinkSuggestions InternalLinkSuggestion[]', 'renderedPageChecks RenderedPageCheck[]', 'siteVerifications SiteVerification[]']:
    check(invalid not in opportunity_block, f'Opportunity contains invalid relation collection: {invalid}')
check('sourceContentItem     ContentItem  @relation("InternalLinkSource"' in schema, 'InternalLinkSuggestion source relation is missing')
check('targetContentItem     ContentItem  @relation("InternalLinkTarget"' in schema, 'InternalLinkSuggestion target relation is missing')

# Prisma JSON write invariants hardened in v0.4.2.
json_helper = read('api/src/common/prisma-json.ts')
check('JSON.stringify' in json_helper and 'JSON.parse' in json_helper, 'JSON write helper must normalize values before Prisma writes')
for relative in [
    'api/src/audit/audit.service.ts',
    'api/src/content/content-refresh.service.ts',
    'api/src/deployments/deployments.service.ts',
    'api/src/experiments/experiments.service.ts',
    'api/src/infrastructure/infrastructure.service.ts',
    'api/src/integrations/integration-store.service.ts',
    'api/src/integrations/strapi.service.ts',
    'api/src/jobs/jobs.service.ts',
    'api/src/onboarding/onboarding.service.ts',
]:
    check('jsonInput' in read(relative), f'Prisma JSON write hardening missing from {relative}')

for model in ['SemanticDocument', 'DomainPlan', 'BrandKit', 'DeploymentSnapshot', 'ImageRequest', 'InternalLinkSuggestion', 'RenderedPageCheck', 'SiteVerification', 'SeoExperiment', 'LearningProfile', 'OnboardingProgress', 'Domain']:
    check(model in models, f'missing Phase 3 Prisma model: {model}')

migration_dir = ROOT / 'api/prisma/migrations'
migrations = sorted(migration_dir.glob('*/migration.sql'))
check(len(migrations) == 3, f'expected 3 migrations, found {len(migrations)}')
phase3 = read('api/prisma/migrations/20260628000300_phase3_intelligence_deployment/migration.sql')
check('CREATE EXTENSION IF NOT EXISTS vector' in phase3, 'Phase 3 migration must enable pgvector')
check('vector(768)' in phase3, 'Phase 3 semantic vectors must use the configured 768 dimensions')
check("ALTER TYPE \"AgentCommandType\" ADD VALUE IF NOT EXISTS 'PROVISION_REVERSE_PROXY'" in phase3, 'Phase 3 migration must add reverse-proxy command')
check(len(re.findall(r'^CREATE TABLE ', phase3, re.MULTILINE)) == 12, 'Phase 3 migration must create 12 tables')
check('USING hnsw' in phase3, 'Phase 3 migration must create the HNSW index')

# Release lockfiles must be portable outside the build environment.
for relative in ['api/package-lock.json', 'remote-agent/package-lock.json', 'web/package-lock.json']:
    lock_text = read(relative)
    check('internal.api.openai.org' not in lock_text, f'private registry URL found in {relative}')
    check('artifactory/api/npm/npm-public' not in lock_text, f'private artifact registry path found in {relative}')

# YAML syntax.
for relative in ['docker-compose.yml', *[str(path.relative_to(ROOT)) for path in sorted((ROOT / 'templates').glob('*/docker-compose.yml'))]]:
    try:
        parsed = yaml.safe_load(read(relative))
        check(isinstance(parsed, dict), f'YAML root must be a mapping: {relative}')
    except Exception as exc:  # noqa: BLE001
        errors.append(f'invalid YAML {relative}: {exc}')

# Template completeness, manifest correctness and placeholders.
template_dirs = sorted(path for path in (ROOT / 'templates').iterdir() if path.is_dir())
check(len(template_dirs) == 6, f'expected 6 templates, found {len(template_dirs)}')
required_template_files = ['template.json', 'Dockerfile', 'docker-compose.yml', 'nginx.conf', 'public/index.html', 'public/styles.css', 'public/health', 'public/robots.txt', 'public/sitemap.xml']
expected_placeholders = {
    'SITE_NAME', 'SITE_TAGLINE', 'SITE_HOSTNAME', 'SITE_URL', 'SITE_TOPIC', 'SITE_LANGUAGE',
    'PRIMARY_COLOR', 'SECONDARY_COLOR', 'ACCENT_COLOR', 'BACKGROUND_COLOR', 'SURFACE_COLOR',
    'TEXT_COLOR', 'LOGO_SVG', 'FAVICON_SVG',
}
for directory in template_dirs:
    for filename in required_template_files:
        check((directory / filename).is_file(), f'{directory.name} missing {filename}')
    try:
        manifest = json.loads((directory / 'template.json').read_text(encoding='utf-8'))
    except Exception as exc:  # noqa: BLE001
        errors.append(f'invalid template manifest {directory.name}: {exc}')
        continue
    check(manifest.get('slug') == directory.name, f'{directory.name} manifest slug mismatch')
    check(manifest.get('deployment') == 'docker-compose', f'{directory.name} deployment must be docker-compose')
    check(manifest.get('healthPath') == '/health', f'{directory.name} health path must be /health')
    check(set(manifest.get('requiredPlaceholders', [])) == expected_placeholders, f'{directory.name} required placeholder list mismatch')
    discovered: set[str] = set()
    for file in directory.rglob('*'):
        if file.is_file() and file.name != 'template.json':
            text = file.read_text(encoding='utf-8')
            discovered.update(re.findall(r'\{\{([A-Z][A-Z0-9_]*)\}\}', text))
    check(discovered <= expected_placeholders, f'{directory.name} contains unknown placeholders: {sorted(discovered - expected_placeholders)}')

# Environment contract.
env = read('.env.example')
for key in [
    'CORS_ORIGINS', 'DATABASE_URL', 'REDIS_URL', 'JWT_SECRET', 'ENCRYPTION_KEY',
    'AGENT_COMMAND_SECRET', 'OLLAMA_BASE_URL', 'OLLAMA_MODEL', 'OLLAMA_EMBEDDING_MODEL',
    'CRAWLER_TIMEOUT_MS', 'CRAWLER_MAX_BYTES', 'CRAWLER_ALLOW_PRIVATE_NETWORKS', 'TEMPLATES_DIR', 'DATA_DIR',
]:
    check(re.search(rf'^{re.escape(key)}=', env, re.MULTILINE) is not None, f'.env.example missing {key}')

# Installer and operational scripts must be executable and valid paths.
for script in sorted((ROOT / 'scripts').glob('*.sh')):
    check(bool(script.stat().st_mode & stat.S_IXUSR), f'script is not executable: {script.name}')

# Runtime .env is allowed in an installed tree. Release archives omit it during packaging.

# High-risk implementation invariants.
infrastructure = read('api/src/infrastructure/infrastructure.service.ts')
agent = read('remote-agent/src/index.ts')
deployments = read('api/src/deployments/deployments.service.ts')
content = read('api/src/content/content-refresh.service.ts')
check('createHmac' in infrastructure and '_signed' in infrastructure, 'remote commands must be HMAC signed')
check('safeDir' in agent and 'Path escapes managed root' in agent, 'remote agent must confine paths to the managed root')
check('manifestChecksum' in deployments and 'sha256' in deployments, 'deployments must use manifest and file checksums')
check('unresolved placeholders' in deployments, 'deployments must reject unresolved template placeholders')
check('qualityReport' in content and 'passed' in content, 'publishing must enforce the quality report')
check((ROOT / 'api/src/auth/workspace-roles.guard.ts').is_file(), 'critical workspace role guard is missing')
check('exec(' not in agent and 'execSync(' not in agent, 'remote agent must not use shell exec helpers')

web_app = read('web/src/app/app.tsx')
web_styles = read('web/src/styles.css')
nginx = read('web/nginx.conf')
check('ThemeProvider' in read('web/src/app/providers.tsx'), 'web theme provider is missing')
check('/onboarding' in web_app and '/integrations' in web_app and '/help' in web_app, 'core Phase 4 routes are missing')
check('--surface' in web_styles and '[data-theme=' in web_styles, 'semantic theme tokens are missing')
check('try_files $uri $uri/ /index.html' in nginx, 'Nginx SPA fallback is missing')
check('location /api/' in nginx, 'Nginx API proxy is missing')

if errors:
    print('Release structure validation failed:', file=sys.stderr)
    for error in errors:
        print(f' - {error}', file=sys.stderr)
    raise SystemExit(1)

print(f'Release structure valid: {len(models)} models, {len(enums)} enums, {len(template_dirs)} templates, {len(migrations)} migrations')
