import { IsDateString, IsObject, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateExperimentDto {
  @IsUUID() siteId!: string;
  @IsOptional() @IsUUID() contentItemId?: string;
  @IsOptional() @IsUUID() opportunityId?: string;
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(80) kind?: string;
  @IsOptional() @IsString() @MaxLength(80) type?: string;
  @IsString() @MinLength(5) @MaxLength(1000) hypothesis!: string;
  @IsString() @MinLength(1) @MaxLength(100) successMetric!: string;
  @IsOptional() @IsObject() baseline?: Record<string, unknown>;
  @IsOptional() @IsObject() action?: Record<string, unknown>;
  @IsOptional() @IsObject() control?: Record<string, unknown>;
  @IsOptional() @IsObject() variant?: Record<string, unknown>;
  @IsOptional() @IsDateString() evaluateAfter?: string;
}

export class ObserveExperimentDto {
  @IsString() @MinLength(1) @MaxLength(100) source!: string;
  @IsObject() metrics!: Record<string, number>;
}
