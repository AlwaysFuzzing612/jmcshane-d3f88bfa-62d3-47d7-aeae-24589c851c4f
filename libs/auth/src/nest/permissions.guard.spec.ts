import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser, RoleName } from '@taskhive/data';
import { PermissionsGuard } from './permissions.guard';
import { AuthAuditSink } from './tokens';

function contextFor(
  user: AuthenticatedUser | undefined,
  method = 'POST',
  url = '/api/tasks'
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user, method, originalUrl: url }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

function userWith(permissions: string[]): AuthenticatedUser {
  return {
    id: 'u1',
    email: 'user@test',
    displayName: 'User',
    role: RoleName.Viewer,
    roleLevel: 1,
    organization: { id: 'o1', name: 'Org', parentId: null },
    permissions,
  };
}

describe('PermissionsGuard', () => {
  let reflector: Reflector;
  let auditSink: AuthAuditSink;
  let guard: PermissionsGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
    auditSink = { denied: jest.fn() };
    guard = new PermissionsGuard(reflector, auditSink);
  });

  it('allows routes that require no permissions', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    await expect(guard.canActivate(contextFor(userWith([])))).resolves.toBe(
      true
    );
  });

  it('allows a user holding the required permission', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['task:create']);
    await expect(
      guard.canActivate(contextFor(userWith(['task:create'])))
    ).resolves.toBe(true);
    expect(auditSink.denied).not.toHaveBeenCalled();
  });

  it('denies and audits a user missing the required permission', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['task:create']);
    await expect(
      guard.canActivate(contextFor(userWith(['task:read'])))
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(auditSink.denied).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'task:create', resourceType: 'endpoint' })
    );
  });

  it('refuses when a protected route somehow has no user attached', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['task:read']);
    await expect(
      guard.canActivate(contextFor(undefined))
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
