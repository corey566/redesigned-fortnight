import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { DashboardService } from './dashboard.service';
@ApiTags('Dashboard') @ApiBearerAuth() @UseGuards(JwtAuthGuard,WorkspaceGuard)
@Controller('workspaces/:workspaceId/dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}
  @Get() overview(@Param('workspaceId') workspaceId: string) { return this.service.overview(workspaceId); }
}
