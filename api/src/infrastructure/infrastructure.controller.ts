import { Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { AgentHeartbeatDto, CompleteAgentCommandDto, CreateServerDto, QueueServerCommandDto } from './infrastructure.dto';
import { InfrastructureService } from './infrastructure.service';

@ApiTags('Infrastructure')
@Controller()
export class InfrastructureController {
  constructor(private readonly service: InfrastructureService) {}

  @Get('workspaces/:workspaceId/servers')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
  @ApiBearerAuth()
  list(@Param('workspaceId') workspaceId: string) { return this.service.list(workspaceId); }

  @Post('workspaces/:workspaceId/servers')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  @ApiBearerAuth()
  create(@Param('workspaceId') workspaceId: string, @Body() body: CreateServerDto) { return this.service.createServer(workspaceId, body); }

  @Post('workspaces/:workspaceId/servers/:serverId/commands')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  @ApiBearerAuth()
  command(@Param('workspaceId') workspaceId: string, @Param('serverId') serverId: string, @Body() body: QueueServerCommandDto) {
    return this.service.queueUserCommand(workspaceId, serverId, body.type, body.payload ?? {});
  }

  @Post('agent/:serverId/heartbeat')
  heartbeat(@Param('serverId') serverId: string, @Headers('x-agent-token') token: string, @Body() body: AgentHeartbeatDto) {
    return this.service.heartbeat(serverId, token, body);
  }

  @Post('agent/:serverId/commands/claim')
  claim(@Param('serverId') serverId: string, @Headers('x-agent-token') token: string) {
    return this.service.claim(serverId, token);
  }

  @Post('agent/:serverId/commands/:commandId/complete')
  complete(@Param('serverId') serverId: string, @Param('commandId') commandId: string, @Headers('x-agent-token') token: string, @Body() body: CompleteAgentCommandDto) {
    return this.service.complete(serverId, token, commandId, body);
  }
}
