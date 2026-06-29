import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { PerformanceService } from './performance.service';

@ApiTags('Performance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('workspaces/:workspaceId/performance')
export class PerformanceController {
  constructor(private readonly performance: PerformanceService) {}

  @Get('summary')
  summary(@Param('workspaceId') workspaceId: string, @Query('siteId') siteId?: string) {
    return this.performance.summary(workspaceId, siteId);
  }

  @Get('search')
  search(
    @Param('workspaceId') workspaceId: string,
    @Query('siteId') siteId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) { return this.performance.search(workspaceId, { siteId, from, to, limit: limit ? Number(limit) : undefined }); }

  @Get('analytics')
  analytics(
    @Param('workspaceId') workspaceId: string,
    @Query('siteId') siteId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) { return this.performance.analytics(workspaceId, { siteId, from, to, limit: limit ? Number(limit) : undefined }); }

  @Get('url-inspections')
  inspections(@Param('workspaceId') workspaceId: string, @Query('siteId') siteId?: string) {
    return this.performance.inspections(workspaceId, siteId);
  }

  @Get('sync-runs')
  syncRuns(@Param('workspaceId') workspaceId: string, @Query('integrationId') integrationId?: string) {
    return this.performance.syncRuns(workspaceId, integrationId);
  }
}
