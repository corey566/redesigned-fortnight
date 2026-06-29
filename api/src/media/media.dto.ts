import { IsIn, IsInt, IsObject, IsOptional, IsString, IsUrl, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

export class ConnectPexelsDto {
  @IsString() @MinLength(10) @MaxLength(500) apiKey!: string;
}

export class ConnectUnsplashDto {
  @IsString() @MinLength(10) @MaxLength(500) accessKey!: string;
}

export class ConnectComfyUiDto {
  @IsUrl({ require_tld: false }) baseUrl!: string;
  @IsObject() workflow!: Record<string, unknown>;
  @IsOptional() @IsString() @MaxLength(200) clientId?: string;
}

export class SearchMediaDto {
  @IsIn(['pexels', 'unsplash']) provider!: 'pexels' | 'unsplash';
  @IsString() @MinLength(2) @MaxLength(300) query!: string;
  @IsOptional() @IsIn(['landscape', 'portrait', 'square']) orientation?: string;
  @IsOptional() @IsInt() @Min(1) @Max(1000) page?: number;
  @IsOptional() @IsInt() @Min(1) @Max(80) perPage?: number;
}

export class AdoptMediaDto {
  @IsUUID() siteId!: string;
  @IsOptional() @IsUUID() contentItemId?: string;
  @IsString() @MinLength(2) @MaxLength(80) provider!: string;
  @IsOptional() @IsString() @MaxLength(300) externalId?: string;
  @IsString() @MinLength(1) @MaxLength(500) name!: string;
  @IsUrl() url!: string;
  @IsOptional() @IsInt() @Min(1) @Max(20000) width?: number;
  @IsOptional() @IsInt() @Min(1) @Max(20000) height?: number;
  @IsOptional() @IsString() @MaxLength(100) mimeType?: string;
  @IsOptional() @IsString() @MaxLength(1000) alternativeText?: string;
  @IsOptional() @IsString() @MaxLength(2000) caption?: string;
  @IsOptional() @IsObject() license?: Record<string, unknown>;
  @IsOptional() @IsObject() attribution?: Record<string, unknown>;
  @IsOptional() @IsObject() provenance?: Record<string, unknown>;
}

export class GenerateMediaDto {
  @IsOptional() @IsUUID() siteId?: string;
  @IsOptional() @IsUUID() contentItemId?: string;
  @IsString() @MinLength(3) @MaxLength(4000) prompt!: string;
  @IsOptional() @IsString() @MaxLength(4000) negativePrompt?: string;
  @IsOptional() @IsInt() @Min(256) @Max(4096) width?: number;
  @IsOptional() @IsInt() @Min(256) @Max(4096) height?: number;
  @IsOptional() @IsString() @MaxLength(200) purpose?: string;
}

export class EvaluateMediaDto {
  @IsString() @MinLength(2) @MaxLength(500) purpose!: string;
  @IsOptional() @IsString() @MaxLength(1000) expectedAltText?: string;
}
