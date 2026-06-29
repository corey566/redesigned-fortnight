import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { CreateExperimentDto, ObserveExperimentDto } from './experiments.dto';
import { ExperimentsService } from './experiments.service';

@ApiTags('Experiments')
@Controller('workspaces/:workspaceId/experiments')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@ApiBearerAuth()
export class ExperimentsController {
  constructor(private readonly service: ExperimentsService) {}

  @Get()
  list(@Param('workspaceId') workspaceId: string) { return this.service.list(workspaceId); }

  @Post()
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateExperimentDto) { return this.service.create(workspaceId, dto); }

  @Post(':id/start')
  start(@Param('workspaceId') workspaceId: string, @Param('id') id: string) { return this.service.start(workspaceId, id); }

  @Post(':id/observe')
  observe(@Param('workspaceId') workspaceId: string, @Param('id') id: string, @Body() dto: ObserveExperimentDto) {
    return this.service.observe(workspaceId, id, dto);
  }

  @Post(':id/evaluate')
  evaluate(@Param('workspaceId') workspaceId: string, @Param('id') id: string) { return this.service.evaluate(workspaceId, id); }
}
