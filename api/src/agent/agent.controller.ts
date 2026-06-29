import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { AgentChatDto, ApprovalDecisionDto } from './agent.dto';
import { AgentService } from './agent.service';

@ApiTags('Agent')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
@Controller('workspaces/:workspaceId/agent')
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  @Post('chat')
  chat(@Param('workspaceId') workspaceId: string, @CurrentUser() user: AuthUser, @Body() dto: AgentChatDto) {
    return this.agent.chat(workspaceId, user.id, dto.message, dto.conversationId);
  }

  @Get('conversations')
  list(@Param('workspaceId') workspaceId: string, @CurrentUser() user: AuthUser) { return this.agent.list(workspaceId, user.id); }

  @Get('approvals')
  approvals(@Param('workspaceId') workspaceId: string) { return this.agent.approvals(workspaceId); }

  @Post('approvals/:approvalId/decision')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  decide(
    @Param('workspaceId') workspaceId: string,
    @Param('approvalId') approvalId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: ApprovalDecisionDto,
  ) {
    return this.agent.decideApproval(workspaceId, user, approvalId, dto.approve);
  }
}
