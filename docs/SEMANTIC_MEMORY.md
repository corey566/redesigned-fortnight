# Semantic Workspace Memory

## Sources

- Strapi content items
- main-site crawl pages
- competitor crawl pages
- SEO opportunities
- Help documentation

## Storage

Vectors are stored in PostgreSQL using pgvector. Content is chunked with overlap, hashed and only re-embedded when changed. Stale chunks are removed during scoped or full reindexing.

## Retrieval

The internal agent automatically retrieves relevant workspace records. API users can search directly:

```text
POST /workspaces/:workspaceId/semantic/search
```

Filters include source type and site. Results never cross workspace boundaries.

## Failure behaviour

When embedding generation fails, the service uses PostgreSQL full-text retrieval. This keeps Help and operational chat functional even when the local model is unavailable.

## Vector dimension

The Phase 3 schema stores 768-dimensional vectors. Provider outputs are truncated or zero-padded and normalized to 768 dimensions before insertion. The default EmbeddingGemma model natively produces 768 dimensions.
