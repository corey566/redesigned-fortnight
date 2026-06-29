import { IsBoolean, IsIn, IsOptional, IsString, IsUrl } from 'class-validator';

const providerTypes = ['INTERNAL_OLLAMA','OLLAMA','OPENAI','ANTHROPIC','GEMINI','OPENAI_COMPATIBLE'] as const;
export class SaveAiProviderDto {
  @IsString() name!: string;
  @IsIn(providerTypes) type!: typeof providerTypes[number];
  @IsOptional() @IsUrl({ require_protocol: true }) baseUrl?: string;
  @IsString() model!: string;
  @IsOptional() @IsString() embeddingModel?: string;
  @IsOptional() @IsString() apiKey?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsBoolean() enabled?: boolean;
}
