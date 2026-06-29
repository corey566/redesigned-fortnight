import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class AgentChatDto {
  @IsString() @MinLength(1) @MaxLength(12000) message!: string;
  @IsOptional() @IsUUID() conversationId?: string;
}

export class ApprovalDecisionDto {
  @IsBoolean() approve!: boolean;
}
