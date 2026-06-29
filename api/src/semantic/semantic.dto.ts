import { IsArray, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class SemanticSearchDto {
  @IsString() query!: string;
  @IsOptional() @IsInt() @Min(1) @Max(30) limit?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) sourceTypes?: string[];
  @IsOptional() @IsString() siteId?: string;
}

export class SemanticIndexDto {
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) sourceTypes?: string[];
}
