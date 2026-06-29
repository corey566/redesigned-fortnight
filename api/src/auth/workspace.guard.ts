import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuthUser } from './current-user.decorator';

@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const workspaceId = request.params?.workspaceId as string | undefined;
    if (!workspaceId) return true;
    const user = request.user as AuthUser | undefined;
    if (!user) throw new ForbiddenException('Authentication required');
    const membership = await this.prisma.workspaceMembership.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: user.id } },
    });
    if (!membership) throw new ForbiddenException('Workspace access denied');
    request.workspaceMembership = membership;
    return true;
  }
}
