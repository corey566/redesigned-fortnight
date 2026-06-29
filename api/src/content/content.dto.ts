import { IsArray, IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';

export class GenerateRefreshDto {
  @IsOptional() @IsArray() @IsString({ each: true }) sourceUrls?: string[];
  @IsOptional() @IsString() instructions?: string;
  @IsOptional() @IsBoolean() includeCompetitorEvidence?: boolean;
}

export class ApplyRevisionDto {
  @IsOptional() @IsBoolean() publish?: boolean;
}

export class UpdateContentDto {
  @IsObject() patch!: Record<string, unknown>;
}
