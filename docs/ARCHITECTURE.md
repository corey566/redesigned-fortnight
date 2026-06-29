# Architecture — Phase 3

## Control plane

The NestJS API is the central control plane. It owns identity, workspace isolation, site and competitor inventory, content records, integrations, metrics, opportunities, semantic memory, AI routing, approvals, jobs, deployments, remote servers, onboarding and audit history.

## Data and execution planes

- **PostgreSQL + pgvector:** durable application data, normalized metrics, revisions, semantic documents, deployment records and audit history
- **Valkey + BullMQ:** long-running jobs, retry policy and scheduling
- **Ollama/OpenAI-compatible providers:** local-first chat, generation, vision and embeddings
- **Remote agents:** signed, expiring and allowlisted Docker operations on site servers
- **Strapi:** current blog source and publishing destination
- **Google/Bing:** owned-site performance and index diagnostics
- **Cloudflare:** DNS and HTTPS controls
- **IndexNow:** changed-URL notifications
- **Pexels/Unsplash/ComfyUI:** optional media sourcing or local generation

## Module boundaries

```text
Authentication ───── identity, JWT and workspace access
Onboarding ───────── first-run discovery, setup state and initial analysis
Sites/Domains ────── main site, supporting sites, domains and site plans
Competitors ──────── competitor inventory and monitoring
Crawler ──────────── robots-aware metadata, links and technical signals
Content ──────────── Strapi content, grounded revisions and publishing
Semantic ─────────── workspace retrieval memory and lexical fallback
Media/Branding ───── provenance, quality checks, logos and brand tokens
Integrations ─────── Google, Bing, Cloudflare, IndexNow and Strapi
Performance ──────── normalized search and analytics data
Opportunities ────── competitor-centred recommendations
Internal Links ───── semantic suggestions and controlled insertion
Verification ─────── rendered-page checks after publish/deploy
Experiments ──────── measured outcomes and bounded learning weights
Jobs ─────────────── queues, retries, schedules and SSE progress
AI Agent ─────────── typed tools, policy checks and approvals
Infrastructure ───── servers and signed remote commands
Deployments ──────── templates, manifests, health checks and rollback
Documentation ────── in-application Help content
Audit ────────────── authenticated mutation history
```

## Closed SEO loop

```text
Connect main site and competitors
→ import owned-site metrics
→ crawl rendered pages
→ index evidence
→ detect content and technical gaps
→ propose a grounded action
→ apply workspace policy or approval
→ publish/deploy through a controlled connector
→ verify rendered output
→ submit changed URLs where configured
→ measure the outcome
→ update bounded learning signals
```

## Autonomy model

- **Advisory:** analysis and recommendations only
- **Approval:** mutations are prepared and require approval
- **Controlled:** read and low-risk actions may execute automatically
- **Autonomous:** read, low-risk and policy-permitted medium-risk actions may execute automatically

`automationPaused` is the owner-controlled emergency stop. High-risk operations remain separately governed and never expose an arbitrary shell.

## Queue model

Supported jobs include:

- crawl
- Strapi sync
- Search Console sync
- Analytics sync
- Bing sync
- grounded content refresh
- IndexNow submission
- opportunity analysis
- semantic-memory reindex
- image generation
- rendered-page verification
- internal-link scan
- experiment evaluation
- initial analysis

Each queue job also has a durable `JobRecord`; clients can subscribe to the SSE job stream.

## Multi-server model

The control plane can run independently from Strapi, the public main site, local AI, crawlers and niche-site hosts. Each managed server registers a restricted agent using a one-time token and a per-server command secret. Agents pull signed jobs outbound, validate them locally and return results to the control plane.

## Deployment model

Site templates are rendered centrally, checksummed and sent to a remote agent as a signed manifest. The agent stages files, verifies every checksum, preserves a snapshot, starts the Docker Compose project, checks container health and rolls back automatically when local health fails. Public HTTPS health is advisory until DNS propagation completes.

## Scale path

The default Docker installation keeps the API and queue processor together for simplicity. The persisted queue contracts allow crawler, AI, media and integration workers to be moved to separate servers later without changing dashboard APIs.
