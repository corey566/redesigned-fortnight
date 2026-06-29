import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { OpportunitiesService } from './opportunities.service';
@ApiTags('Opportunities') @ApiBearerAuth() @UseGuards(JwtAuthGuard,WorkspaceGuard)
@Controller('workspaces/:workspaceId/opportunities')
export class OpportunitiesController { constructor(private readonly service: OpportunitiesService) {} @Get() list(@Param('workspaceId') id:string){return this.service.list(id)} @Post('analyze') analyze(@Param('workspaceId') id:string){return this.service.analyze(id)} }
