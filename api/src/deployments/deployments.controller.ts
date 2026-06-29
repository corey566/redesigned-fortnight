import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { DeploymentTargetDto, LaunchPlanDto } from './deployments.dto';
import { DeploymentsService } from './deployments.service';

@ApiTags('Site Deployments')
@Controller('workspaces/:workspaceId/deployments')
@UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
@ApiBearerAuth()
export class DeploymentsController {
  constructor(private readonly service: DeploymentsService) {}

  @Post('launch-plan')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  launchPlan(@Param('workspaceId') workspaceId: string, @Body() dto: LaunchPlanDto) { return this.service.launchPlan(workspaceId, dto); }

  @Get('templates')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
  templates(@Param('workspaceId') workspaceId: string) { return this.service.listTemplates(workspaceId); }

  @Get()
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
  list(@Param('workspaceId') workspaceId: string) { return this.service.list(workspaceId); }

  @Post('preview')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  preview(@Param('workspaceId') workspaceId: string, @Body() dto: DeploymentTargetDto) { return this.service.preview(workspaceId, dto); }

  @Post()
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  create(@Param('workspaceId') workspaceId: string, @Body() dto: DeploymentTargetDto) { return this.service.deploy(workspaceId, dto); }

  @Post(':deploymentId/snapshot')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  snapshot(@Param('workspaceId') workspaceId: string, @Param('deploymentId') deploymentId: string) { return this.service.snapshot(workspaceId, deploymentId); }

  @Post(':deploymentId/rollback/:snapshotId')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  rollback(@Param('workspaceId') workspaceId: string, @Param('deploymentId') deploymentId: string, @Param('snapshotId') snapshotId: string) {
    return this.service.rollback(workspaceId, deploymentId, snapshotId);
  }

  @Post(':deploymentId/remove')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  remove(@Param('workspaceId') workspaceId: string, @Param('deploymentId') deploymentId: string) { return this.service.remove(workspaceId, deploymentId); }
}
