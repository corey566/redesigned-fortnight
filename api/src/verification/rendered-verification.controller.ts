import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { VerifyRenderedPageDto } from './rendered-verification.dto';
import { RenderedVerificationService } from './rendered-verification.service';

@ApiTags('Rendered Page Verification')
@Controller('workspaces/:workspaceId/rendered-checks')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@ApiBearerAuth()
export class RenderedVerificationController {
  constructor(private readonly service: RenderedVerificationService) {}

  @Get()
  list(@Param('workspaceId') workspaceId: string, @Query('siteId') siteId?: string) { return this.service.list(workspaceId, siteId); }

  @Post()
  verify(@Param('workspaceId') workspaceId: string, @Body() dto: VerifyRenderedPageDto) {
    return this.service.verify(workspaceId, dto);
  }
}
