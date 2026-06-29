# AI Agent — Phase 3

## Purpose

The embedded assistant is a workspace-aware operating agent. It answers questions from stored evidence and performs tasks through typed application tools. It never receives unrestricted database, credential or shell access.

## Processing path

```text
User request
→ workspace context retrieval
→ model/provider routing
→ typed tool selection
→ argument validation
→ policy and permission check
→ direct read, queued job or approval
→ result verification
→ audit/conversation record
```

## Current tool families

### Read and explanation

- dashboard summary
- onboarding status
- semantic workspace search
- priority opportunities
- licensed-image search

### Analysis and synchronization

- respectful site or competitor crawl
- Search Console synchronization
- Google Analytics synchronization
- semantic reindex
- opportunity analysis
- rendered-page verification
- internal-link scan
- experiment evaluation

### Content and media

- grounded content-refresh proposal
- local image-generation request
- accessible brand-kit generation
- IndexNow changed-URL submission

### Sites and infrastructure

- supporting-site plan
- draft site creation from an approved plan
- deployment preview
- restricted site deployment
- deployment snapshot
- rollback
- Google DNS verification completion

### Owner controls

- pause all workspace automation
- resume workspace automation

## Provider routing

The built-in path uses Ollama. Users can add OpenAI or any compatible endpoint. Provider credentials are encrypted at rest. Task routing can keep sensitive data local while assigning optional external providers to permitted tasks.

## Retrieval and grounding

The agent retrieves only records in the active workspace. Semantic memory can include content, crawl pages, competitor evidence, opportunities and Help documentation. When embeddings are unavailable, the system falls back to PostgreSQL lexical search.

Generated content is a proposal, not assumed truth. The content pipeline records evidence, unsupported claims and research-required items. A failed quality report blocks publishing.

## Policy rules

- Read actions may execute immediately.
- Crawls and imports are low risk.
- Content, media and planning actions are medium risk.
- Publishing, DNS changes, site creation, deployment and rollback are high impact and are governed by workspace policy or approval.
- The agent cannot bypass the global pause.
- The agent cannot create arbitrary remote commands.

## Accuracy boundary

No model can guarantee perfect factual accuracy. The application reduces errors with retrieval, structured output, deterministic validation, evidence records, post-publish verification, outcome measurement and owner intervention.
