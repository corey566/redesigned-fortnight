import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { CreateCompetitorDto } from './competitors.dto';
import { CompetitorsService } from './competitors.service';
@ApiTags('Competitors') @ApiBearerAuth() @UseGuards(JwtAuthGuard,WorkspaceGuard)
@Controller('workspaces/:workspaceId/competitors')
export class CompetitorsController {
  constructor(private readonly service: CompetitorsService) {}
  @Get() list(@Param('workspaceId') workspaceId: string) { return this.service.list(workspaceId); }
  @Post() create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateCompetitorDto) { return this.service.create(workspaceId, dto); }
}
