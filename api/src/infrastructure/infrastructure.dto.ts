import { Type } from 'class-transformer';
import { Allow, IsBoolean, IsIn, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const USER_COMMAND_TYPES = [
  'HEALTH_CHECK',
  'READ_LOGS',
  'DOCKER_COMPOSE_PULL',
  'DOCKER_COMPOSE_UP',
  'DOCKER_COMPOSE_RESTART',
  'VERIFY_HTTP',
  'PROVISION_REVERSE_PROXY',
] as const;

export class CreateServerDto {
  @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @IsString() @MinLength(1) @MaxLength(253) hostname!: string;
  @IsOptional() @IsString() @MaxLength(500) managedRoot?: string;
}

export class AgentHeartbeatDto {
  @IsOptional() @IsObject() metrics?: Record<string, unknown>;
  @IsOptional() @IsObject() capabilities?: Record<string, unknown>;
}

export class CompleteAgentCommandDto {
  @IsBoolean() ok!: boolean;
  @IsOptional() @Allow() result?: unknown;
  @IsOptional() @IsString() @MaxLength(4000) error?: string;
}

export class QueueServerCommandDto {
  @IsString()
  @IsIn(USER_COMMAND_TYPES)
  type!: (typeof USER_COMMAND_TYPES)[number];

  @IsOptional()
  @IsObject()
  payload?: Record<string, unknown>;
}
