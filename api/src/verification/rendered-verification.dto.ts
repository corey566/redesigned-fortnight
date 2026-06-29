import { IsOptional, IsUrl, IsUUID } from 'class-validator';

export class VerifyRenderedPageDto {
  @IsUUID() siteId!: string;
  @IsOptional() @IsUUID() contentItemId?: string;
  @IsOptional() @IsUrl() url?: string;
}
