export enum RoleName {
  Owner = 'owner',
  Admin = 'admin',
  Viewer = 'viewer',
}

/**
 * Privilege ordering used for role inheritance: a role holds every
 * capability granted at or below its level.
 */
export const ROLE_LEVELS: Record<RoleName, number> = {
  [RoleName.Viewer]: 1,
  [RoleName.Admin]: 2,
  [RoleName.Owner]: 3,
};
