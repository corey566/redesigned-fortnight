import { IsBoolean, IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { AutonomyMode } from './workspaces.types';
export class UpdateWorkspaceDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsEnum(AutonomyMode) autonomyMode?: keyof typeof AutonomyMode;
  @IsOptional() @IsBoolean() automationPaused?: boolean;
  @IsOptional() @IsBoolean() allowHighRiskAuto?: boolean;
  @IsOptional() @IsObject() settings?: Record<string, unknown>;
}
