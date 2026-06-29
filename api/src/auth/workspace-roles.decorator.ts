import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const WORKSPACE_ROLES_KEY = 'workspaceRoles';
export const WorkspaceRoles = (...roles: UserRole[]) => SetMetadata(WORKSPACE_ROLES_KEY, roles);
