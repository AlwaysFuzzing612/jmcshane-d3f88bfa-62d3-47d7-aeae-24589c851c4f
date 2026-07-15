import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { AuthenticatedUser } from '@taskhive/data';
import { PermissionName } from '../lib/permissions';
import { PERMISSIONS_KEY } from './decorators';
import { AUTH_AUDIT_SINK, AuthAuditSink } from './tokens';

/**
 * Enforces @RequirePermissions() metadata against the hydrated user's
 * permission set. Runs after JwtAuthGuard. Denials are reported to the
 * audit sink before the request is rejected.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(AUTH_AUDIT_SINK)
    private readonly auditSink?: AuthAuditSink
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<
      PermissionName[] | undefined
    >(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = (request as Request & { user?: AuthenticatedUser }).user;
    if (!user) {
      // Only reachable if a route demands permissions but skipped
      // authentication — treat as a misconfiguration and refuse.
      throw new ForbiddenException('Access denied');
    }

    const missing = required.filter(
      (permission) => !user.permissions.includes(permission)
    );
    if (missing.length > 0) {
      await this.auditSink?.denied({
        actor: user,
        action: missing.join(', '),
        resourceType: 'endpoint',
        detail: `${request.method} ${request.originalUrl}`,
      });
      throw new ForbiddenException(
        'You do not have permission to perform this action'
      );
    }

    return true;
  }
}
