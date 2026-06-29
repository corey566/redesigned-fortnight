import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { CreateSiteDto } from './sites.dto';
import { SitesService } from './sites.service';
@ApiTags('Sites') @ApiBearerAuth() @UseGuards(JwtAuthGuard,WorkspaceGuard)
@Controller('workspaces/:workspaceId/sites')
export class SitesController {
  constructor(private readonly service: SitesService) {}
  @Get() list(@Param('workspaceId') workspaceId: string) { return this.service.list(workspaceId); }
  @Get(':siteId') get(@Param('workspaceId') workspaceId: string, @Param('siteId') siteId: string) { return this.service.get(workspaceId, siteId); }
  @Post() create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateSiteDto) { return this.service.create(workspaceId, dto); }
}
