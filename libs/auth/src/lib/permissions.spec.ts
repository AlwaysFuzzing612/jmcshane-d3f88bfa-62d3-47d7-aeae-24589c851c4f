import { RoleName } from '@taskhive/data';
import {
  ALL_PERMISSIONS,
  PermissionName,
  permissionsForRole,
  roleHasPermission,
} from './permissions';

describe('permission catalog', () => {
  const expectedGrants: Record<RoleName, PermissionName[]> = {
    [RoleName.Viewer]: ['task:read'],
    [RoleName.Admin]: [
      'task:read',
      'task:create',
      'task:update',
      'task:delete',
      'audit:read',
    ],
    [RoleName.Owner]: [
      'task:read',
      'task:create',
      'task:update',
      'task:delete',
      'audit:read',
      'org:manage',
    ],
  };

  it.each(Object.values(RoleName))(
    'grants %s exactly the documented permissions',
    (role) => {
      expect(permissionsForRole(role).sort()).toEqual(
        [...expectedGrants[role]].sort()
      );
    }
  );

  it('denies every write permission to viewers', () => {
    const writes: PermissionName[] = [
      'task:create',
      'task:update',
      'task:delete',
    ];
    for (const permission of writes) {
      expect(roleHasPermission(RoleName.Viewer, permission)).toBe(false);
    }
  });

  it('keeps the audit log away from viewers', () => {
    expect(roleHasPermission(RoleName.Viewer, 'audit:read')).toBe(false);
    expect(roleHasPermission(RoleName.Admin, 'audit:read')).toBe(true);
    expect(roleHasPermission(RoleName.Owner, 'audit:read')).toBe(true);
  });

  it('reserves org management for owners', () => {
    expect(roleHasPermission(RoleName.Viewer, 'org:manage')).toBe(false);
    expect(roleHasPermission(RoleName.Admin, 'org:manage')).toBe(false);
    expect(roleHasPermission(RoleName.Owner, 'org:manage')).toBe(true);
  });

  it('makes every admin permission available to owners (inheritance)', () => {
    for (const permission of ALL_PERMISSIONS) {
      if (roleHasPermission(RoleName.Admin, permission)) {
        expect(roleHasPermission(RoleName.Owner, permission)).toBe(true);
      }
      if (roleHasPermission(RoleName.Viewer, permission)) {
        expect(roleHasPermission(RoleName.Admin, permission)).toBe(true);
      }
    }
  });
});
