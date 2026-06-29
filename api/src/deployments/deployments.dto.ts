import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class DeploymentTargetDto {
  @IsUUID() siteId!: string;
  @IsUUID() serverId!: string;
  @IsUUID() templateId!: string;
}

export class LaunchDnsDto {
  @IsString() @MaxLength(100) zoneId!: string;
  @IsOptional() @IsIn(['A', 'AAAA', 'CNAME']) type?: 'A' | 'AAAA' | 'CNAME';
  @IsString() @MaxLength(253) content!: string;
  @IsOptional() @IsBoolean() proxied?: boolean;
}

export class LaunchPlanDto {
  @IsUUID() planId!: string;
  @IsUUID() serverId!: string;
  @IsOptional() @IsUUID() templateId?: string;
  @IsOptional() @IsBoolean() provisionProxy?: boolean;
  @IsOptional() @IsString() @MaxLength(2000) brandingInstructions?: string;
  @IsOptional() @ValidateNested() @Type(() => LaunchDnsDto) dns?: LaunchDnsDto;
}
