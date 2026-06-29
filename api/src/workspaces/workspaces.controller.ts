import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { WorkspaceGuard } from '../auth/workspace.guard';
import { WorkspaceRoles } from '../auth/workspace-roles.decorator';
import { WorkspaceRolesGuard } from '../auth/workspace-roles.guard';
import { UpdateWorkspaceDto } from './workspaces.dto';
import { WorkspacesService } from './workspaces.service';

@ApiTags('Workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspaceAccessController {
  constructor(private readonly service: WorkspacesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.listForUser(user.id);
  }
}

@ApiTags('Workspace Settings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard)
@Controller('workspaces/:workspaceId')
export class WorkspacesController {
  constructor(private readonly service: WorkspacesService) {}

  @Get()
  get(@Param('workspaceId') id: string) {
    return this.service.get(id);
  }

  @Patch()
  @WorkspaceRoles(UserRole.OWNER, UserRole.ADMIN)
  update(@Param('workspaceId') id: string, @Body() dto: UpdateWorkspaceDto) {
    return this.service.update(id, dto);
  }
}
