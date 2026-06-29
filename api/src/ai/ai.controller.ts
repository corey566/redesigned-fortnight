import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { AiService } from './ai.service';
import { SaveAiProviderDto } from './ai.dto';
@ApiTags('AI') @ApiBearerAuth() @UseGuards(JwtAuthGuard,WorkspaceGuard,WorkspaceRolesGuard)
@Controller('workspaces/:workspaceId/ai')
export class AiController {
  constructor(private readonly ai:AiService){}
  @Get('health') health(@Param('workspaceId')id:string){return this.ai.health(id)}
  @Get('providers') providers(@Param('workspaceId')id:string){return this.ai.listProviders(id)}
  @Post('providers') @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN) create(@Param('workspaceId')w:string,@Body()dto:SaveAiProviderDto){return this.ai.saveProvider(w,dto)}
  @Patch('providers/:providerId') @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN) update(@Param('workspaceId')w:string,@Param('providerId')id:string,@Body()dto:SaveAiProviderDto){return this.ai.saveProvider(w,dto,id)}
  @Post('providers/:providerId/default') @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN) setDefault(@Param('workspaceId')w:string,@Param('providerId')id:string){return this.ai.setDefault(w,id)}
  @Delete('providers/:providerId') @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN) remove(@Param('workspaceId')w:string,@Param('providerId')id:string){return this.ai.removeProvider(w,id)}
}
