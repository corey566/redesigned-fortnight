import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditService } from './audit.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const request = context.switchToHttp().getRequest();
    const method = String(request.method ?? 'GET').toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return next.handle();

    const workspaceId = request.params?.workspaceId as string | undefined;
    const userId = request.user?.id as string | undefined;
    if (!workspaceId && !userId) return next.handle();

    const startedAt = Date.now();
    const base = {
      workspaceId,
      userId,
      action: `${method} ${request.route?.path ?? request.path ?? request.url}`,
      entityType: this.entityType(request.route?.path ?? request.path ?? ''),
      entityId: this.entityId(request.params ?? {}),
      ipAddress: request.ip ?? request.socket?.remoteAddress,
    };

    return next.handle().pipe(tap({
      next: () => {
        void this.audit.record({
          ...base,
          metadata: {
            outcome: 'SUCCEEDED',
            durationMs: Date.now() - startedAt,
            params: this.safeParams(request.params ?? {}),
          },
        }).catch(() => undefined);
      },
      error: (error) => {
        void this.audit.record({
          ...base,
          metadata: {
            outcome: 'FAILED',
            durationMs: Date.now() - startedAt,
            statusCode: error?.status ?? 500,
            error: error instanceof Error ? error.message : String(error),
            params: this.safeParams(request.params ?? {}),
          },
        }).catch(() => undefined);
      },
    }));
  }

  private entityType(path: string) {
    const clean = path.replace(/^\//, '').split('/').filter(Boolean);
    const workspaceIndex = clean.indexOf(':workspaceId');
    return clean[workspaceIndex >= 0 ? workspaceIndex + 1 : 0] ?? 'application';
  }

  private entityId(params: Record<string, unknown>) {
    const preferred = ['contentId', 'revisionId', 'siteId', 'competitorId', 'jobId', 'serverId', 'recordId'];
    for (const key of preferred) {
      if (params[key]) return String(params[key]);
    }
    return undefined;
  }

  private safeParams(params: Record<string, unknown>) {
    return Object.fromEntries(Object.entries(params).filter(([key]) => !/token|secret|password|key/i.test(key)));
  }
}
