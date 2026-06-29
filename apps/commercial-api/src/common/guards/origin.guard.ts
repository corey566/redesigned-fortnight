import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";

function allowedOrigins(): Set<string> {
  return new Set(
    (process.env.CORS_ORIGINS ?? "")
      .split(",")
      .map((value) => value.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );
}

@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return true;

    const origin = request.headers.origin as string | undefined;
    if (!origin) {
      // Public server-to-server endpoints such as license refresh and Stripe
      // webhooks do not carry a browser session cookie. Cookie-authenticated
      // mutations must provide an Origin so CSRF attempts fail closed.
      if (request.cookies?.sw_session) {
        throw new ForbiddenException("Missing request origin.");
      }
      return true;
    }

    if (!allowedOrigins().has(origin.replace(/\/+$/, ""))) {
      throw new ForbiddenException("Untrusted request origin.");
    }
    return true;
  }
}
