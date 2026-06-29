# SearchWeave OS Installation

## Requirements

- 64-bit Linux; Ubuntu Server 24.04 LTS recommended
- Docker Engine
- Docker Compose plugin
- OpenSSL and curl
- 8 CPU cores and 16 GB RAM for a practical installation
- 150 GB available SSD storage
- Root or sudo access

A GPU is optional. Local text models run on CPU but are slower. Local image generation generally benefits from a supported GPU.

## Install from release archive

```bash
unzip searchweave-os-v0.5.0.zip
cd searchweave-os-v0.5.0
sudo ./scripts/install.sh
```

The default installation directory is `/opt/searchweave-os`. Override it with:

```bash
SEARCHWEAVE_HOME=/srv/searchweave sudo -E ./scripts/install.sh
```

Disable local Ollama:

```bash
INSTALL_LOCAL_AI=false sudo -E ./scripts/install.sh
```

## What the installer does

1. Verifies Docker, Compose and OpenSSL.
2. Copies the clean release into the installation directory.
3. Generates database, JWT, encryption, bootstrap and agent secrets.
4. Builds the API and web images.
5. Starts PostgreSQL, Valkey, API, web and optional Ollama.
6. Applies all Prisma migrations from the API container.
7. Seeds six templates and the Help library.
8. Optionally downloads configured local AI models.
9. Prints the dashboard URL and owner bootstrap token.

## First login

Open `http://SERVER_IP:3000` and enter the bootstrap token displayed by the installer. Create the owner account and continue through the visual onboarding wizard.

## Public HTTPS

For Google OAuth and production use, expose SearchWeave through an HTTPS reverse proxy. Proxy the public hostname to port 3000 and set:

```env
PUBLIC_BASE_URL=https://seo.example.com
APP_UI_URL=https://seo.example.com
GOOGLE_REDIRECT_URI=https://seo.example.com/api/v1/integrations/google/callback
CORS_ORIGINS=https://seo.example.com
```

Rebuild after changing environment values:

```bash
cd /opt/searchweave-os
docker compose up -d --build api web
```

## Remote server agent

Create a server in Infrastructure, save the one-time agent token and command secret, then run the provided installer on the remote Linux server:

```bash
sudo CONTROL_PLANE_URL=https://seo.example.com \
  WORKSPACE_ID=... \
  SERVER_ID=... \
  AGENT_TOKEN=... \
  COMMAND_SECRET=... \
  ./scripts/install-agent.sh
```

The remote agent is restricted to its managed root and an allowlist of signed commands.

## Upgrade

```bash
cd /opt/searchweave-os
sudo ./scripts/update.sh
```

The update script creates a pre-update backup when possible, rebuilds services, applies migrations, validates health and reseeds documentation.

## Backup

```bash
sudo /opt/searchweave-os/scripts/backup.sh
```

Copy backups to a different physical system or object store.

## Diagnostics

```bash
sudo /opt/searchweave-os/scripts/diagnose.sh
```

The diagnostic output redacts common secret patterns but should still be reviewed before sharing.
