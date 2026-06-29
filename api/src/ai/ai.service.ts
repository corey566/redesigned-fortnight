import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { PrismaService } from '../database/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { AiMessage, AiReply, AiTool } from './ai.types';
import { SaveAiProviderDto } from './ai.dto';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly encryption: EncryptionService,
  ) {}

  async chat(workspaceId: string, messages: AiMessage[], tools?: AiTool[]): Promise<AiReply> {
    const provider = await this.resolveProvider(workspaceId);
    const client = this.client(provider);
    const response = await client.chat.completions.create({
      model: provider.model,
      messages: messages as any,
      tools: tools as any,
      tool_choice: tools?.length ? 'auto' : undefined,
      temperature: 0.2,
    });
    const message = response.choices[0]?.message;
    return {
      content: message?.content ?? '',
      toolCalls: message?.tool_calls ?? [],
      provider: provider.name,
      model: provider.model,
      usage: response.usage,
    };
  }

  async embed(workspaceId: string, texts: string[]): Promise<{ vectors: number[][]; provider: string; model: string }> {
    if (!texts.length) return { vectors: [], provider: 'none', model: 'none' };
    const provider = await this.resolveProvider(workspaceId);
    const model = provider.embeddingModel
      ?? this.config.get<string>('OLLAMA_EMBEDDING_MODEL')
      ?? 'embeddinggemma';
    const client = this.client(provider);
    try {
      const response = await client.embeddings.create({ model, input: texts });
      const dimensions = this.config.get<number>('EMBEDDING_DIMENSIONS') ?? 768;
      return {
        vectors: response.data.map((entry) => this.normalizeVector(entry.embedding, dimensions)),
        provider: provider.name,
        model,
      };
    } catch (error) {
      throw new BadGatewayException(
        `Embedding provider failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async evaluateImage(
    workspaceId: string,
    input: { imageUrl: string; purpose: string; expectedAltText?: string },
  ): Promise<Record<string, unknown>> {
    const provider = await this.resolveProvider(workspaceId);
    const client = this.client(provider);
    try {
      const response = await client.chat.completions.create({
        model: provider.model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Evaluate an image for a website. Return JSON only with integer scores from 0 to 100 for relevance, clarity, brandSafety, accessibility, plus arrays issues and recommendations. Never infer sensitive traits about people.',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: JSON.stringify({ purpose: input.purpose, expectedAltText: input.expectedAltText }) },
              { type: 'image_url', image_url: { url: input.imageUrl } },
            ],
          },
        ] as any,
      });
      const raw = response.choices[0]?.message?.content ?? '{}';
      return JSON.parse(raw.replace(/^```json\s*|\s*```$/g, ''));
    } catch (error) {
      throw new BadGatewayException(
        `Vision provider failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async listProviders(workspaceId: string) {
    const rows = await this.prisma.aiProvider.findMany({
      where: { workspaceId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
    return rows.map((row: any) => ({
      ...row,
      apiKeyEncrypted: undefined,
      hasApiKey: Boolean(row.apiKeyEncrypted),
    }));
  }

  async saveProvider(workspaceId: string, dto: SaveAiProviderDto, id?: string) {
    if (dto.isDefault) {
      await this.prisma.aiProvider.updateMany({ where: { workspaceId, isDefault: true }, data: { isDefault: false } });
    }
    const data: any = {
      name: dto.name,
      type: dto.type,
      baseUrl: dto.baseUrl,
      model: dto.model,
      embeddingModel: dto.embeddingModel,
      isDefault: dto.isDefault ?? false,
      enabled: dto.enabled ?? true,
    };
    if (dto.apiKey) data.apiKeyEncrypted = this.encryption.encrypt(dto.apiKey);
    const row = id
      ? await this.prisma.aiProvider.update({ where: { id }, data })
      : await this.prisma.aiProvider.create({ data: { workspaceId, ...data } });
    return { ...row, apiKeyEncrypted: undefined, hasApiKey: Boolean(row.apiKeyEncrypted) };
  }

  async setDefault(workspaceId: string, id: string) {
    await this.prisma.$transaction(async (tx: any) => {
      await tx.aiProvider.updateMany({ where: { workspaceId }, data: { isDefault: false } });
      await tx.aiProvider.update({ where: { id }, data: { isDefault: true, enabled: true } });
    });
    return this.listProviders(workspaceId);
  }

  async removeProvider(workspaceId: string, id: string) {
    const row = await this.prisma.aiProvider.findFirstOrThrow({ where: { id, workspaceId } });
    await this.prisma.aiProvider.delete({ where: { id: row.id } });
    return { deleted: true, id };
  }

  async health(workspaceId: string) {
    try {
      const result = await this.chat(workspaceId, [{ role: 'user', content: 'Reply with OK only.' }]);
      return { ok: true, provider: result.provider, model: result.model };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async resolveProvider(workspaceId: string) {
    const dbProvider = await this.prisma.aiProvider.findFirst({
      where: { workspaceId, enabled: true, isDefault: true },
    });
    return {
      name: dbProvider?.name ?? 'Internal Ollama',
      type: dbProvider?.type ?? 'INTERNAL_OLLAMA',
      baseUrl: dbProvider?.baseUrl ?? this.config.getOrThrow<string>('OLLAMA_BASE_URL'),
      apiKey: dbProvider?.apiKeyEncrypted
        ? this.encryption.decrypt(dbProvider.apiKeyEncrypted)
        : (dbProvider?.type === 'OPENAI' ? this.config.get<string>('OPENAI_API_KEY') : 'ollama'),
      model: dbProvider?.model ?? this.config.getOrThrow<string>('OLLAMA_MODEL'),
      embeddingModel: dbProvider?.embeddingModel ?? undefined,
    };
  }

  private client(provider: { baseUrl: string; apiKey?: string }) {
    return new OpenAI({ baseURL: provider.baseUrl, apiKey: provider.apiKey || 'not-required' });
  }

  private normalizeVector(input: number[], dimensions: number) {
    const vector = input.slice(0, dimensions);
    while (vector.length < dimensions) vector.push(0);
    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    return magnitude > 0 ? vector.map((value) => value / magnitude) : vector;
  }
}
