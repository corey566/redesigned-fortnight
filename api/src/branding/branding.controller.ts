import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { GenerateBrandKitDto } from './branding.dto';
import { BrandingService } from './branding.service';

@ApiTags('Branding')
@Controller('workspaces/:workspaceId/branding')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@ApiBearerAuth()
export class BrandingController {
  constructor(private readonly service: BrandingService) {}

  @Get(':siteId')
  get(@Param('workspaceId') workspaceId: string, @Param('siteId') siteId: string) {
    return this.service.get(workspaceId, siteId);
  }

  @Post(':siteId/generate')
  generate(@Param('workspaceId') workspaceId: string, @Param('siteId') siteId: string, @Body() dto: GenerateBrandKitDto) {
    return this.service.generate(workspaceId, siteId, dto.instructions);
  }
}
