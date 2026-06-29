#!/usr/bin/env bash
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo "Run with sudo"; exit 1; }
: "${CONTROL_PLANE_URL:?Set CONTROL_PLANE_URL}"
: "${SERVER_ID:?Set SERVER_ID}"
: "${AGENT_TOKEN:?Set AGENT_TOKEN}"
: "${COMMAND_SECRET:?Set COMMAND_SECRET}"
ROOT="${SEARCHWEAVE_AGENT_HOME:-${AGENT_HOME:-/opt/searchweave-agent}}"
MANAGED_ROOT="${MANAGED_ROOT:-/opt/seo-sites}"
command -v node >/dev/null || { echo "Node.js 20+ is required"; exit 1; }
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
[[ "$NODE_MAJOR" -ge 20 ]] || { echo "Node.js 20+ is required; detected $(node --version)"; exit 1; }
command -v docker >/dev/null || { echo "Docker is required"; exit 1; }
mkdir -p "$ROOT" "$MANAGED_ROOT"
cp -a "$(cd "$(dirname "$0")/../remote-agent" && pwd)/." "$ROOT/"
cd "$ROOT"
npm ci
npm run build
npm prune --omit=dev
cat > /etc/searchweave-agent.env <<ENV
CONTROL_PLANE_URL=$CONTROL_PLANE_URL
SERVER_ID=$SERVER_ID
AGENT_TOKEN=$AGENT_TOKEN
COMMAND_SECRET=$COMMAND_SECRET
MANAGED_ROOT=$MANAGED_ROOT
POLL_MS=${POLL_MS:-5000}
ENV
chmod 600 /etc/searchweave-agent.env
cat > /etc/systemd/system/searchweave-agent.service <<SERVICE
[Unit]
Description=SearchWeave OS Remote Agent
After=network-online.target docker.service
Wants=network-online.target
Requires=docker.service

[Service]
Type=simple
EnvironmentFile=/etc/searchweave-agent.env
WorkingDirectory=$ROOT
ExecStart=$(command -v node) $ROOT/dist/index.js
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$MANAGED_ROOT /var/run/docker.sock
PrivateTmp=true

[Install]
WantedBy=multi-user.target
SERVICE
systemctl daemon-reload
systemctl enable --now searchweave-agent
systemctl --no-pager status searchweave-agent || true
