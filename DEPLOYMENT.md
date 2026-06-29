# Deployment

## 1. Prepare configuration

```bash
cp .env.example .env
node scripts/generate-license-keys.mjs > signing-keys.env
```

Copy the generated values into `.env`, store the private keys and password pepper in a production secret manager, and securely delete `signing-keys.env`. Replace every `CHANGE_ME` and `example.com` value.

Validate the configuration:

```bash
node scripts/check-env.mjs .env
```

## 2. Install

```bash
./scripts/install.sh
```

The bundled reverse proxy listens on `127.0.0.1:4180`. Put that endpoint behind your public TLS terminator (for example, an existing Nginx, Caddy, load balancer, or Cloudflare Tunnel). Do not expose PostgreSQL, port 4100, or port 4101 publicly.

## 3. Verify

```bash
curl -fsS http://127.0.0.1:4101/api/v1/health/live
curl -fsS http://127.0.0.1:4101/api/v1/health/ready
curl -I http://127.0.0.1:4180
npm run docs:validate
npm run smoke:http
```

## 4. Release gate

Run the Playwright suite against staging, execute a database backup and restore drill, activate and revoke a test license, replay Stripe webhook fixtures, and verify rollback before sending production traffic.
