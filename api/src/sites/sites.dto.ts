import { IsBoolean, IsEnum, IsOptional, IsString, IsUrl } from 'class-validator';
import { SiteType } from '@prisma/client';
export class CreateSiteDto {
  @IsString() name!: string;
  @IsUrl({ require_protocol: true }) url!: string;
  @IsString() hostname!: string;
  @IsEnum(SiteType) type!: SiteType;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() country?: string;
}
