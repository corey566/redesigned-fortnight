import { Body, Controller, Param, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { ConnectStrapiDto, StrapiEntryDto, StrapiPublishDto } from './strapi.dto';
import { StrapiService } from './strapi.service';

@ApiTags('Strapi Integration')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
@Controller('workspaces/:workspaceId/sites/:siteId/integrations')
export class IntegrationsController {
  constructor(private readonly strapi: StrapiService) {}

  @Post('strapi/connect')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  connect(
    @Param('workspaceId') workspaceId: string,
    @Param('siteId') siteId: string,
    @Body() dto: ConnectStrapiDto,
  ) { return this.strapi.connect(workspaceId, siteId, dto); }

  @Post('strapi/test')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.CONTENT_MANAGER)
  test(@Param('siteId') siteId: string) { return this.strapi.test(siteId); }

  @Post('strapi/sync')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.CONTENT_MANAGER)
  sync(@Param('siteId') siteId: string) { return this.strapi.syncSiteContent(siteId); }

  @Post('strapi/entries')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.CONTENT_MANAGER)
  createEntry(@Param('siteId') siteId: string, @Body() dto: StrapiEntryDto) {
    return this.strapi.createEntry(siteId, dto.data);
  }

  @Post('strapi/content/:contentId/update')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.CONTENT_MANAGER)
  updateEntry(
    @Param('siteId') siteId: string,
    @Param('contentId') contentId: string,
    @Body() dto: StrapiEntryDto,
  ) { return this.strapi.updateEntry(siteId, contentId, dto.data); }

  @Post('strapi/content/:contentId/publish')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.CONTENT_MANAGER)
  publishEntry(
    @Param('siteId') siteId: string,
    @Param('contentId') contentId: string,
    @Body() dto: StrapiPublishDto,
  ) { return this.strapi.publishContentItem(siteId, contentId, dto.data); }

  @Post('strapi/media')
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN, UserRole.SEO_MANAGER, UserRole.CONTENT_MANAGER)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
  uploadMedia(
    @Param('workspaceId') workspaceId: string,
    @Param('siteId') siteId: string,
    @UploadedFile() file: { buffer: Buffer; mimetype: string; originalname: string; size: number },
    @Body() body: { alternativeText?: string; caption?: string; contentItemId?: string },
  ) { return this.strapi.uploadMedia(workspaceId, siteId, file, body); }
}
