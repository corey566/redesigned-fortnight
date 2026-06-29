# Deployment and Rollback

## Remote agent security

- outbound polling connection
- per-server token
- per-server HMAC command secret
- 15-minute signed-command expiry
- command payload schema validation
- no arbitrary shell command endpoint
- managed-root path restriction
- symlink and path-traversal checks
- maximum file count and payload size
- SHA-256 verification for every file

## Shared proxy

`PROVISION_REVERSE_PROXY` installs a Caddy Docker Proxy service on an explicitly selected deployment server. The proxy listens on ports 80 and 443 and reads approved template labels through the Docker socket. Because Docker-socket access is privileged, this command should be enabled only on dedicated site-hosting servers.

## Atomic deployment

1. files are written to staging;
2. checksums are verified;
3. previous site files are snapshotted;
4. staging is renamed into place;
5. Docker Compose starts the site;
6. container health is checked;
7. failed startup restores the previous snapshot.

## Manual snapshots

Snapshots are versioned per deployment and kept under the managed root. Rollback stops the current deployment, restores the selected snapshot, starts containers and verifies health.

## DNS

The launch-plan endpoint can create a Cloudflare A, AAAA or CNAME record when the user supplies the zone and destination. The platform does not infer a server’s public IP or purchase domains.
