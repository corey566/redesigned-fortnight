import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { ApplyInternalLinkDto, ScanInternalLinksDto } from './internal-links.dto';
import { InternalLinksService } from './internal-links.service';

@ApiTags('Internal Links')
@Controller('workspaces/:workspaceId/internal-links')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@ApiBearerAuth()
export class InternalLinksController {
  constructor(private readonly service: InternalLinksService) {}

  @Get()
  list(@Param('workspaceId') workspaceId: string, @Query('status') status?: string) { return this.service.list(workspaceId, status); }

  @Post('scan')
  scan(@Param('workspaceId') workspaceId: string, @Body() dto: ScanInternalLinksDto) {
    return this.service.scan(workspaceId, dto.siteId, dto.limit);
  }

  @Post(':suggestionId/apply')
  apply(@Param('workspaceId') workspaceId: string, @Param('suggestionId') suggestionId: string, @Body() dto: ApplyInternalLinkDto) {
    return this.service.apply(workspaceId, suggestionId, dto.publish ?? false);
  }

  @Post(':suggestionId/reject')
  reject(@Param('workspaceId') workspaceId: string, @Param('suggestionId') suggestionId: string) {
    return this.service.reject(workspaceId, suggestionId);
  }
}
