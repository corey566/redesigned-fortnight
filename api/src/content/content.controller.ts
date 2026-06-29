import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { ContentService } from './content.service';
import { ContentRefreshService } from './content-refresh.service';
import { ApplyRevisionDto, GenerateRefreshDto } from './content.dto';

@ApiTags('Content')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('workspaces/:workspaceId/content')
export class ContentController {
  constructor(
    private readonly service: ContentService,
    private readonly refresh: ContentRefreshService,
  ) {}

  @Get()
  list(
    @Param('workspaceId') workspaceId: string,
    @Query('siteId') siteId?: string,
    @Query('status') status?: string,
  ) { return this.service.list(workspaceId, siteId, status); }

  @Get(':contentId')
  get(@Param('workspaceId') workspaceId: string, @Param('contentId') contentId: string) {
    return this.service.get(workspaceId, contentId);
  }

  @Get(':contentId/revisions')
  revisions(@Param('workspaceId') workspaceId: string, @Param('contentId') contentId: string) {
    return this.service.revisions(workspaceId, contentId);
  }

  @Post(':contentId/refresh-proposal')
  generateRefresh(
    @Param('workspaceId') workspaceId: string,
    @Param('contentId') contentId: string,
    @Body() dto: GenerateRefreshDto,
  ) { return this.refresh.generate(workspaceId, contentId, dto); }

  @Post(':contentId/revisions/:revisionId/apply')
  applyRevision(
    @Param('workspaceId') workspaceId: string,
    @Param('contentId') contentId: string,
    @Param('revisionId') revisionId: string,
    @Body() dto: ApplyRevisionDto,
  ) { return this.refresh.apply(workspaceId, contentId, revisionId, dto.publish ?? false); }
}
