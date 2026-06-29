import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  API_PREFIX: z.string().default('api/v1'),
  PUBLIC_BASE_URL: z.string().url().default('http://localhost:8080'),
  APP_UI_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().optional(),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://valkey:6379'),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('12h'),
  ENCRYPTION_KEY: z.string().min(32),
  BOOTSTRAP_TOKEN: z.string().min(12).optional(),
  OLLAMA_BASE_URL: z.string().url().default('http://ollama:11434/v1'),
  OLLAMA_MODEL: z.string().default('qwen3:8b'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-5-mini'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().url().optional(),
  CRAWLER_USER_AGENT: z.string().default('SearchWeaveBot/0.4 (+https://localhost/docs)'),
  CRAWLER_MAX_PAGES: z.coerce.number().int().min(1).max(1000).default(100),
  CRAWLER_DELAY_MS: z.coerce.number().int().min(100).default(800),
  CRAWLER_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
  CRAWLER_MAX_BYTES: z.coerce.number().int().min(65536).max(52428800).default(5242880),
  CRAWLER_ALLOW_PRIVATE_NETWORKS: z.enum(['true', 'false']).default('false'),
  AGENT_COMMAND_SECRET: z.string().min(32),
  TEMPLATES_DIR: z.string().default('/app/templates'),
  DATA_DIR: z.string().default('/app/data'),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().refine((value) => value === 768, 'EMBEDDING_DIMENSIONS must be 768 for the Phase 3 pgvector schema').default(768),
  OLLAMA_EMBEDDING_MODEL: z.string().default('embeddinggemma'),
  DEFAULT_PROJECT_ID: z.string().uuid().optional(),
});

export type AppEnv = z.infer<typeof schema>;

export function validateEnv(input: Record<string, unknown>): AppEnv {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Error(`Invalid environment: ${result.error.message}`);
  }
  return result.data;
}
