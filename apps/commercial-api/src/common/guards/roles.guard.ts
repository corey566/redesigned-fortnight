import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { MembershipRole } from "../auth.types.js";
import { PLATFORM_ADMIN_KEY } from "../decorators/platform-admin.decorator.js";
import { ROLES_KEY } from "../decorators/roles.decorator.js";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const auth = request.auth;
    if (!auth) return true;

    const platformOnly = this.reflector.getAllAndOverride<boolean>(
      PLATFORM_ADMIN_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (platformOnly && !auth.isPlatformAdmin) {
      throw new ForbiddenException("Platform administrator access required.");
    }

    const roles = this.reflector.getAllAndOverride<MembershipRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles?.length && !roles.includes(auth.role)) {
      throw new ForbiddenException("Insufficient organization permissions.");
    }
    return true;
  }
}
