import { IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';

export class UpdateOnboardingStepDto {
  @IsString() step!: string;
  @IsOptional() @IsBoolean() completed?: boolean;
  @IsOptional() @IsObject() data?: Record<string, unknown>;
}

export class OnboardingPreferencesDto {
  @IsOptional() @IsString() goal?: string;
  @IsOptional() @IsString() experienceLevel?: string;
  @IsOptional() @IsString() preferredAiMode?: string;
  @IsOptional() @IsBoolean() enableAutomation?: boolean;
  @IsOptional() @IsBoolean() requireApprovalForPublishing?: boolean;
}
