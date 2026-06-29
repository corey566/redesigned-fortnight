import { IsBoolean, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class ScanInternalLinksDto {
  @IsUUID() siteId!: string;
  @IsOptional() @IsInt() @Min(1) @Max(500) limit?: number;
}

export class ApplyInternalLinkDto {
  @IsOptional() @IsBoolean() publish?: boolean;
}
