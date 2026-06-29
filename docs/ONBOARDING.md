# First-Run Onboarding

The setup experience has two levels.

## Installation level

Before login, `/setup/status` reports whether an owner exists. `/setup/guide` describes the installation sequence without exposing secrets.

## Workspace level

Each workspace receives its own onboarding record and progress state.

Required steps:

1. Welcome and architecture
2. System discovery
3. Main-site registration
4. Strapi mapping
5. AI health test
6. Competitor registration
7. Automation-policy selection
8. Initial analysis
9. Completion review

Optional steps:

- Search Console, Analytics, Bing and IndexNow
- Cloudflare DNS
- Remote deployment servers

## System discovery

Discovery checks persisted resources and tests the configured AI provider. The AI step is not marked complete merely because an endpoint exists; a successful health test must be saved.

## Initial analysis

The initial-analysis job executes:

```text
Strapi sync
→ main-site crawl
→ competitor crawls
→ opportunity generation
→ semantic-memory indexing
```

Competitor failures are recorded individually, allowing the remaining comparison pipeline to complete.
