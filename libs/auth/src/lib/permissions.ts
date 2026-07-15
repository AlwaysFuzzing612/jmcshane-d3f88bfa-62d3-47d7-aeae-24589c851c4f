import { ROLE_LEVELS, RoleName } from '@taskhive/data';

/**
 * Single source of truth for what each role may do. A role holds a
 * permission when its level meets the permission's minimum level, which is
 * how role inheritance works: Owner (3) ⊇ Admin (2) ⊇ Viewer (1).
 *
 * The catalog is mirrored into the database at seed time so grants are
 * inspectable, but authorization decisions always run against this map.
 */
export const PERMISSION_CATALOG = {
  'task:read': {
    minLevel: 1,
    description: 'View tasks within the accessible organizations',
  },
  'task:create': {
    minLevel: 2,
    description: 'Create tasks in the accessible organizations',
  },
  'task:update': {
    minLevel: 2,
    description: 'Edit tasks in the accessible organizations',
  },
  'task:delete': {
    minLevel: 2,
    description: 'Delete tasks in the accessible organizations',
  },
  'audit:read': {
    minLevel: 2,
    description: 'Read the audit log',
  },
  'org:manage': {
    minLevel: 3,
    description: 'Manage organization settings and members',
  },
} as const;

export type PermissionName = keyof typeof PERMISSION_CATALOG;

export const ALL_PERMISSIONS = Object.keys(
  PERMISSION_CATALOG
) as PermissionName[];

export function roleHasPermission(
  role: RoleName,
  permission: PermissionName
): boolean {
  return ROLE_LEVELS[role] >= PERMISSION_CATALOG[permission].minLevel;
}

export function permissionsForRole(role: RoleName): PermissionName[] {
  return ALL_PERMISSIONS.filter((permission) =>
    roleHasPermission(role, permission)
  );
}
