import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUrl, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CrawlJobDto {
  @IsUrl({ require_tld: false }) targetUrl!: string;
  @IsOptional() @IsUUID() siteId?: string;
  @IsOptional() @IsUUID() competitorId?: string;
  @IsOptional() @IsInt() @Min(1) @Max(1000) maxPages?: number;
}

export class SiteJobDto { @IsUUID() siteId!: string; }

export class SearchConsoleJobDto extends SiteJobDto {
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsArray() @IsIn(['date', 'query', 'page', 'country', 'device'], { each: true }) dimensions?: string[];
  @IsOptional() @IsInt() @Min(1) @Max(25000) rowLimit?: number;
}

export class AnalyticsJobDto extends SiteJobDto {
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100000) limit?: number;
}

export class BingJobDto extends SiteJobDto {
  @IsOptional() @IsUrl({ require_tld: false }) siteUrl?: string;
}

export class ContentRefreshJobDto {
  @IsUUID() contentId!: string;
  @IsOptional() @IsArray() @IsUrl({ require_tld: false }, { each: true }) sourceUrls?: string[];
  @IsOptional() @IsString() @MaxLength(6000) instructions?: string;
  @IsOptional() @IsBoolean() includeCompetitorEvidence?: boolean;
}

export class IndexNowJobDto {
  @IsArray() @IsUrl({ require_tld: false }, { each: true }) urls!: string[];
}

export class MemoryReindexJobDto {
  @IsOptional() @IsUUID() siteId?: string;
  @IsOptional() @IsArray() @IsIn(['content', 'crawl', 'documentation', 'opportunity'], { each: true }) sourceTypes?: string[];
}

export class ImageGenerateJobDto {
  @IsOptional() @IsUUID() siteId?: string;
  @IsOptional() @IsUUID() contentItemId?: string;
  @IsString() @MaxLength(4000) prompt!: string;
  @IsOptional() @IsString() @MaxLength(4000) negativePrompt?: string;
  @IsOptional() @IsInt() @Min(256) @Max(4096) width?: number;
  @IsOptional() @IsInt() @Min(256) @Max(4096) height?: number;
  @IsOptional() @IsString() @MaxLength(200) purpose?: string;
}

export class RenderedVerifyJobDto extends SiteJobDto {
  @IsOptional() @IsUUID() contentItemId?: string;
  @IsOptional() @IsUrl({ require_tld: false }) url?: string;
}

export class InternalLinksJobDto extends SiteJobDto {
  @IsOptional() @IsInt() @Min(1) @Max(500) limit?: number;
}

export class ExperimentEvaluateJobDto { @IsUUID() experimentId!: string; }
