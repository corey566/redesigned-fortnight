import { IsBoolean, IsObject, IsOptional, IsString, IsUrl } from 'class-validator';

export class ConnectStrapiDto {
  @IsUrl({ require_protocol: true }) baseUrl!: string;
  @IsString() apiToken!: string;
  @IsOptional() @IsString() contentTypeUid?: string;
  @IsOptional() @IsString() version?: string;
  @IsObject() fieldMapping!: Record<string, string>;
  @IsOptional() @IsUrl({ require_protocol: true }) publishEndpoint?: string;
  @IsOptional() @IsBoolean() supportsDraftPublish?: boolean;
}

export class StrapiEntryDto {
  @IsObject() data!: Record<string, unknown>;
}

export class StrapiPublishDto {
  @IsOptional() @IsObject() data?: Record<string, unknown>;
}
