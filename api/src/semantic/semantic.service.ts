import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { AiService } from '../ai/ai.service';

interface IndexableDocument {
  sourceType: string;
  sourceId: string;
  siteId?: string;
  contentItemId?: string;
  title?: string;
  content: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class SemanticService {
  constructor(private readonly prisma: PrismaService, private readonly ai: AiService) {}

  async indexWorkspace(workspaceId: string, input: { siteId?: string; sourceTypes?: string[] } = {}) {
    const requested = new Set(input.sourceTypes ?? ['content', 'crawl', 'documentation', 'opportunity']);
    const documents: IndexableDocument[] = [];

    if (requested.has('content')) {
      const rows = await this.prisma.contentItem.findMany({
        where: { site: { workspaceId }, ...(input.siteId ? { siteId: input.siteId } : {}) },
        include: { site: true },
      });
      for (const row of rows as any[]) {
        documents.push(...this.chunk({
          sourceType: 'content',
          sourceId: row.id,
          siteId: row.siteId,
          contentItemId: row.id,
          title: row.title,
          content: [row.title, row.summary, row.bodyText].filter(Boolean).join('\n\n'),
          metadata: { slug: row.slug, status: row.status, siteUrl: row.site.url },
        }));
      }
    }

    if (requested.has('crawl')) {
      const pages = await this.prisma.crawlPage.findMany({
        where: {
          crawlRun: {
            workspaceId,
            ...(input.siteId ? { siteId: input.siteId } : {}),
          },
        },
        include: { crawlRun: true },
        take: 5000,
      });
      for (const page of pages as any[]) {
        documents.push(...this.chunk({
          sourceType: page.crawlRun.competitorId ? 'competitor_page' : 'crawl_page',
          sourceId: page.id,
          siteId: page.crawlRun.siteId ?? undefined,
          title: page.title ?? page.h1 ?? page.url,
          content: [page.title, page.metaDescription, page.h1, JSON.stringify(page.headings)].filter(Boolean).join('\n'),
          metadata: { url: page.url, wordCount: page.wordCount, statusCode: page.statusCode },
        }));
      }
    }

    if (requested.has('documentation')) {
      const pages = await this.prisma.documentationPage.findMany({
        where: { published: true, OR: [{ workspaceId }, { workspaceId: null }] },
      });
      for (const page of pages as any[]) {
        documents.push(...this.chunk({
          sourceType: 'documentation',
          sourceId: page.id,
          title: page.title,
          content: page.bodyMarkdown,
          metadata: { slug: page.slug, category: page.category },
        }));
      }
    }

    if (requested.has('opportunity')) {
      const rows = await this.prisma.opportunity.findMany({ where: { workspaceId }, take: 2000 });
      for (const row of rows as any[]) {
        documents.push({
          sourceType: 'opportunity',
          sourceId: row.id,
          siteId: row.siteId ?? undefined,
          title: row.title,
          content: `${row.title}\n${row.reason}\n${JSON.stringify(row.evidence)}\n${JSON.stringify(row.actionPlan)}`,
          metadata: { type: row.type, priority: row.priority, score: row.score, status: row.status },
        });
      }
    }

    const eligible = documents.filter((doc) => doc.content.trim().length >= 30);
    const pruneTypes = [...new Set([
      ...(requested.has('content') ? ['content'] : []),
      ...(requested.has('crawl') ? ['crawl_page', 'competitor_page'] : []),
      ...(requested.has('documentation') ? ['documentation'] : []),
      ...(requested.has('opportunity') ? ['opportunity'] : []),
    ])];
    let pruned = 0;
    if (pruneTypes.length) {
      const expected = new Set(eligible.map((doc) => `${doc.sourceType}:${doc.sourceId}`));
      const stale = await this.prisma.semanticDocument.findMany({
        where: {
          workspaceId,
          sourceType: { in: pruneTypes },
          ...(input.siteId ? { siteId: input.siteId } : {}),
        },
        select: { id: true, sourceType: true, sourceId: true },
      });
      const staleIds = (stale as any[])
        .filter((row) => !expected.has(`${row.sourceType}:${row.sourceId}`))
        .map((row) => row.id);
      if (staleIds.length) {
        const result = await this.prisma.semanticDocument.deleteMany({ where: { id: { in: staleIds } } });
        pruned = result.count;
      }
    }

    let indexed = 0;
    let skipped = 0;
    for (const batch of this.batches(eligible, 16)) {
      const hashes = batch.map((doc) => this.hash(doc.content));
      const existing = await this.prisma.semanticDocument.findMany({
        where: {
          workspaceId,
          OR: batch.map((doc) => ({ sourceType: doc.sourceType, sourceId: doc.sourceId })),
        },
        select: { sourceType: true, sourceId: true, contentHash: true },
      });
      const existingMap = new Map((existing as any[]).map((row) => [`${row.sourceType}:${row.sourceId}`, row.contentHash]));
      const changed = batch.filter((doc, index) => existingMap.get(`${doc.sourceType}:${doc.sourceId}`) !== hashes[index]);
      skipped += batch.length - changed.length;
      if (!changed.length) continue;
      const embedded = await this.ai.embed(workspaceId, changed.map((doc) => doc.content));
      for (let index = 0; index < changed.length; index += 1) {
        const doc = changed[index];
        const contentHash = this.hash(doc.content);
        const vector = this.vectorLiteral(embedded.vectors[index]);
        await this.prisma.$executeRawUnsafe(
          `INSERT INTO "SemanticDocument" ("id","workspaceId","siteId","contentItemId","sourceType","sourceId","title","content","contentHash","metadata","embedding","embeddingModel","createdAt","updatedAt")
           VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::vector,$11,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
           ON CONFLICT ("workspaceId","sourceType","sourceId") DO UPDATE SET
             "siteId"=EXCLUDED."siteId","contentItemId"=EXCLUDED."contentItemId","title"=EXCLUDED."title","content"=EXCLUDED."content",
             "contentHash"=EXCLUDED."contentHash","metadata"=EXCLUDED."metadata","embedding"=EXCLUDED."embedding",
             "embeddingModel"=EXCLUDED."embeddingModel","updatedAt"=CURRENT_TIMESTAMP`,
          workspaceId,
          doc.siteId ?? null,
          doc.contentItemId ?? null,
          doc.sourceType,
          doc.sourceId,
          doc.title ?? null,
          doc.content,
          contentHash,
          JSON.stringify(doc.metadata ?? {}),
          vector,
          embedded.model,
        );
        indexed += 1;
      }
    }
    return { indexed, skipped, pruned, discovered: documents.length };
  }

  async search(workspaceId: string, input: { query: string; limit?: number; sourceTypes?: string[]; siteId?: string }) {
    const limit = Math.min(Math.max(input.limit ?? 8, 1), 30);
    try {
      const embedded = await this.ai.embed(workspaceId, [input.query]);
      const vector = this.vectorLiteral(embedded.vectors[0]);
      const rows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT "id","sourceType","sourceId","siteId","contentItemId","title","content","metadata",
                1 - ("embedding" <=> $1::vector) AS similarity
         FROM "SemanticDocument"
         WHERE "workspaceId"=$2
           AND ($3::text[] IS NULL OR "sourceType" = ANY($3::text[]))
           AND ($4::text IS NULL OR "siteId"=$4)
           AND "embedding" IS NOT NULL
         ORDER BY "embedding" <=> $1::vector
         LIMIT $5`,
        vector,
        workspaceId,
        input.sourceTypes?.length ? input.sourceTypes : null,
        input.siteId ?? null,
        limit,
      );
      return { mode: 'semantic', provider: embedded.provider, model: embedded.model, results: rows };
    } catch (error) {
      const terms = input.query.trim();
      const rows = await this.prisma.$queryRawUnsafe<any[]>(
        `SELECT "id","sourceType","sourceId","siteId","contentItemId","title","content","metadata",
                ts_rank_cd(to_tsvector('simple',coalesce("title",'') || ' ' || "content"), plainto_tsquery('simple',$1)) AS similarity
         FROM "SemanticDocument"
         WHERE "workspaceId"=$2
           AND ($3::text[] IS NULL OR "sourceType" = ANY($3::text[]))
           AND ($4::text IS NULL OR "siteId"=$4)
           AND to_tsvector('simple',coalesce("title",'') || ' ' || "content") @@ plainto_tsquery('simple',$1)
         ORDER BY similarity DESC
         LIMIT $5`,
        terms || input.query,
        workspaceId,
        input.sourceTypes?.length ? input.sourceTypes : null,
        input.siteId ?? null,
        limit,
      );
      return { mode: 'lexical-fallback', warning: error instanceof Error ? error.message : String(error), results: rows };
    }
  }

  async stats(workspaceId: string) {
    const grouped = await this.prisma.semanticDocument.groupBy({
      by: ['sourceType'], where: { workspaceId }, _count: { _all: true },
    });
    return { total: (grouped as any[]).reduce((sum, row) => sum + row._count._all, 0), bySource: grouped };
  }

  private chunk(doc: IndexableDocument) {
    const max = 1800;
    const overlap = 220;
    const normalized = doc.content.replace(/\s+/g, ' ').trim();
    if (normalized.length <= max) return [doc];
    const output: IndexableDocument[] = [];
    let start = 0;
    let index = 0;
    while (start < normalized.length) {
      const end = Math.min(normalized.length, start + max);
      output.push({ ...doc, sourceId: `${doc.sourceId}:chunk:${index}`, content: normalized.slice(start, end), metadata: { ...(doc.metadata ?? {}), chunk: index } });
      if (end >= normalized.length) break;
      start = end - overlap;
      index += 1;
    }
    return output;
  }

  private *batches<T>(items: T[], size: number) {
    for (let index = 0; index < items.length; index += size) yield items.slice(index, index + size);
  }

  private hash(value: string) { return createHash('sha256').update(value).digest('hex'); }
  private vectorLiteral(values: number[]) { return `[${values.map((value) => Number.isFinite(value) ? value.toFixed(8) : '0').join(',')}]`; }
}
