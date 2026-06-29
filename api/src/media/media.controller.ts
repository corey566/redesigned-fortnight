import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import {
  AdoptMediaDto,
  ConnectComfyUiDto,
  ConnectPexelsDto,
  ConnectUnsplashDto,
  EvaluateMediaDto,
  GenerateMediaDto,
  SearchMediaDto,
} from './media.dto';
import { MediaService } from './media.service';

@ApiTags('Images and Media')
@Controller('workspaces/:workspaceId/media')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
@ApiBearerAuth()
export class MediaController {
  constructor(private readonly service: MediaService) {}

  @Get('assets')
  assets(@Param('workspaceId') workspaceId: string, @Query('siteId') siteId?: string) { return this.service.assets(workspaceId, siteId); }

  @Post('providers/pexels')
  pexels(@Param('workspaceId') workspaceId: string, @Body() dto: ConnectPexelsDto) { return this.service.connectPexels(workspaceId, dto.apiKey); }

  @Post('providers/unsplash')
  unsplash(@Param('workspaceId') workspaceId: string, @Body() dto: ConnectUnsplashDto) { return this.service.connectUnsplash(workspaceId, dto.accessKey); }

  @Post('providers/comfyui')
  comfy(@Param('workspaceId') workspaceId: string, @Body() dto: ConnectComfyUiDto) { return this.service.connectComfyUi(workspaceId, dto); }

  @Post('search')
  search(@Param('workspaceId') workspaceId: string, @Body() dto: SearchMediaDto) { return this.service.search(workspaceId, dto); }

  @Post('adopt')
  adopt(@Param('workspaceId') workspaceId: string, @Body() dto: AdoptMediaDto) { return this.service.adopt(workspaceId, dto); }

  @Post('generate')
  generate(@Param('workspaceId') workspaceId: string, @Body() dto: GenerateMediaDto) { return this.service.generate(workspaceId, dto); }

  @Post(':assetId/evaluate')
  evaluate(@Param('workspaceId') workspaceId: string, @Param('assetId') assetId: string, @Body() dto: EvaluateMediaDto) {
    return this.service.evaluate(workspaceId, assetId, dto);
  }
}
