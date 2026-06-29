import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  REQUIRED_CAPABILITIES_KEY,
} from "./requires-capabilities.decorator";
import { ReadinessService } from "./readiness.service";
import { CapabilityKey } from "./readiness.types";

@Injectable()
export class CapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly readiness: ReadinessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required =
      this.reflector.getAllAndOverride<CapabilityKey[]>(
        REQUIRED_CAPABILITIES_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];

    if (required.length === 0) {
      return true;
    }

    const results = await this.readiness.preflight(required);
    const blocked = results.filter((result) => !result.ready);

    if (blocked.length === 0) {
      return true;
    }

    throw new HttpException(
      {
        statusCode: 428,
        code: "CAPABILITY_NOT_READY",
        message:
          blocked.length === 1
            ? `${blocked[0].label} is not ready`
            : "One or more required capabilities are not ready",
        capabilities: blocked,
      },
      428,
    );
  }
}
