# Phase 5 V1 Product Behavior

## Rule

No expensive or infrastructure-changing function may begin until SearchWeave verifies:

1. The application license allows the function.
2. Required integrations exist.
3. Required settings are complete.
4. Required services are healthy.
5. The user has permission.
6. The workspace has not exceeded its entitlement or budget.
7. Any required approval has been granted.

## User experience

A missing configuration must never produce a generic failure such as:

```text
Crawler failed
Internal server error
Deployment error
```

Instead, SearchWeave returns a guided precondition response:

```text
Crawler cannot start yet

Missing:
- Crawler user agent
- AI provider

Actions:
- Open crawler settings
- Open AI settings
- View setup guide
```

The UI opens the correct settings screen or documentation page.

## Recommended next V1 additions

- Replace the environment integration provider with the real Prisma integration provider.
- Add workspace-aware readiness.
- Add role and permission checks.
- Add quota checks from license entitlements.
- Add live health probes for Ollama, Cloudflare, server agents, Redis, PostgreSQL, and backup storage.
- Add setup completion tracking.
- Add Playwright tests for every documentation deep link.
- Add centralized failure reporting.
