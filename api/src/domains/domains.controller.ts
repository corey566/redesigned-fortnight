import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { AddDomainDto, ApproveDomainPlanDto, CheckDomainDto, PlanSiteDto } from './domains.dto';
import { DomainsService } from './domains.service';

@ApiTags('Domains and Site Planning')
@Controller('workspaces/:workspaceId/domains')
@UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
@ApiBearerAuth()
export class DomainsController {
  constructor(private readonly service: DomainsService) {}

  @Get()
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
  list(@Param('workspaceId') workspaceId: string) { return this.service.list(workspaceId); }

  @Post()
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  add(@Param('workspaceId') workspaceId: string, @Body() dto: AddDomainDto) { return this.service.add(workspaceId, dto); }

  @Post('check')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  check(@Param('workspaceId') workspaceId: string, @Body() dto: CheckDomainDto) { return this.service.check(workspaceId, dto.hostname); }

  @Post('plans')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER)
  plan(@Param('workspaceId') workspaceId: string, @Body() dto: PlanSiteDto) { return this.service.plan(workspaceId, dto); }

  @Get('plans')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.ANALYST)
  plans(@Param('workspaceId') workspaceId: string, @Query('status') status?: string) { return this.service.plans(workspaceId, status); }

  @Post('plans/:planId/approve')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  approve(@Param('workspaceId') workspaceId: string, @Param('planId') planId: string, @Body() dto: ApproveDomainPlanDto) {
    return this.service.approve(workspaceId, planId, dto.hostname);
  }

  @Post('plans/:planId/create-site')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  createSite(@Param('workspaceId') workspaceId: string, @Param('planId') planId: string) {
    return this.service.createSiteFromPlan(workspaceId, planId);
  }
}
