import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { AuthContext } from "../auth.types.js";
export const CurrentAuth = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext => {
    const request = context.switchToHttp().getRequest();
    return request.auth as AuthContext;
  },
);
