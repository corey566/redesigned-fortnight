# Phase 3 Functional Guide

## 1. Semantic memory

The memory index stores content, crawl pages, documentation and opportunity records in PostgreSQL. Embeddings are created through the configured AI gateway. When embeddings are unavailable, search falls back to PostgreSQL full-text search.

Use background reindexing for large workspaces:

```text
POST /workspaces/:workspaceId/jobs/memory-reindex
```

## 2. Media

Supported providers:

- Pexels for licensed external images
- Unsplash for licensed/hotlinked images and attribution metadata
- ComfyUI for local image generation

Every adopted or generated asset stores provider, source type, external identifier, dimensions, alt text, licence, attribution, provenance, checksum and optional quality score.

## 3. Domain planning

A plan compares the requested topic with the main site and current opportunities. It recommends a separate site only when the topic can serve a distinct audience independently. A subdomain must belong to a registered parent domain. A root-domain plan requires a real domain supplied by the owner before approval.

## 4. Branding

The AI proposes positioning, tagline, personality, colours and typography. SVG logo and favicon output is deterministic and checked for readable text contrast. Templates consume the approved brand tokens.

## 5. Deployment

Templates are rendered into a staging directory and transferred as base64 files with SHA-256 checksums. The remote agent validates command signatures, expiry, payload equality, managed-root paths and file checksums before starting containers.

Container health is mandatory. Public HTTPS health is advisory by default because DNS propagation may not be complete. A failed container health check automatically restores the previous deployment when one exists.

## 6. Learning loop

Experiments compare a numeric baseline with observed or imported metrics. Directional results are classified as winner, neutral, loser or inconclusive. The learning profile updates only small bounded weights; it does not silently rewrite core algorithms.
