import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { SemanticIndexDto, SemanticSearchDto } from './semantic.dto';
import { SemanticService } from './semantic.service';

@ApiTags('Semantic Memory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@Controller('workspaces/:workspaceId/semantic')
export class SemanticController {
  constructor(private readonly service: SemanticService) {}
  @Get('stats') stats(@Param('workspaceId') workspaceId: string) { return this.service.stats(workspaceId); }
  @Post('search') search(@Param('workspaceId') workspaceId: string, @Body() dto: SemanticSearchDto) { return this.service.search(workspaceId, dto); }
  @Post('index') index(@Param('workspaceId') workspaceId: string, @Body() dto: SemanticIndexDto) { return this.service.indexWorkspace(workspaceId, dto); }
}
