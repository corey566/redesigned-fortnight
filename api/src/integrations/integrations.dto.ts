import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUrl, Max, Min } from 'class-validator';

export class GoogleAuthorizeDto {
  @IsOptional() @IsArray() @IsIn(['search_console', 'analytics', 'site_verification'], { each: true }) services?: string[];
  @IsOptional() @IsString() returnUrl?: string;
}

export class ConfigureSearchConsoleDto {
  @IsString() siteId: string;
  @IsString() siteUrl: string;
}

export class SearchConsoleSyncDto {
  @IsString() siteId: string;
  @IsOptional() @IsString() startDate?: string;
  @IsOptional() @IsString() endDate?: string;
  @IsOptional() @IsArray() @IsIn(['date', 'query', 'page', 'country', 'device'], { each: true }) dimensions?: string[];
  @IsOptional() @IsInt() @Min(1) @Max(25000) rowLimit?: number;
}

export class AnalyticsConfigureDto {
  @IsString() siteId: string;
  @IsString() propertyId: string;
}

export class AnalyticsSyncDto {
  @IsString() siteId: string;
  @IsOptional() @IsString() startDate?: string;
  @IsOptional() @IsString() endDate?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100000) limit?: number;
}

export class CloudflareConnectDto {
  @IsString() apiToken: string;
  @IsOptional() @IsString() zoneId?: string;
  @IsOptional() @IsString() zoneName?: string;
}

export class CloudflareDnsDto {
  @IsString() zoneId: string;
  @IsIn(['A', 'AAAA', 'CNAME', 'TXT', 'MX']) type: string;
  @IsString() name: string;
  @IsString() content: string;
  @IsOptional() @IsBoolean() proxied?: boolean;
  @IsOptional() @IsInt() @Min(1) ttl?: number;
}


export class CloudflareHttpsDto {
  @IsString() zoneId: string;
  @IsOptional() @IsIn(['off', 'flexible', 'full', 'strict']) sslMode?: string;
  @IsOptional() @IsBoolean() alwaysUseHttps?: boolean;
  @IsOptional() @IsBoolean() automaticHttpsRewrites?: boolean;
  @IsOptional() @IsBoolean() universalSsl?: boolean;
}

export class IndexNowConnectDto {
  @IsString() key: string;
  @IsOptional() @IsUrl({ require_tld: false }) endpoint?: string;
  @IsOptional() @IsUrl({ require_tld: false }) keyLocation?: string;
}

export class IndexNowSubmitDto {
  @IsArray() @IsUrl({ require_tld: false }, { each: true }) urls: string[];
}

export class BingConnectDto {
  @IsString() apiKey: string;
  @IsOptional() @IsString() siteUrl?: string;
}

export class BingSyncDto {
  @IsString() siteId: string;
  @IsOptional() @IsString() siteUrl?: string;
}

export class SubmitSitemapDto {
  @IsString() siteId: string;
  @IsUrl({ require_tld: false }) sitemapUrl: string;
}

export class InspectUrlDto {
  @IsString() siteId: string;
  @IsUrl({ require_tld: false }) inspectedUrl: string;
  @IsOptional() @IsString() languageCode?: string;
}
