export interface OrgNode {
  id: string;
  parentId: string | null;
}

/**
 * Organizations a user can reach: their own, plus any organization whose
 * parent is theirs. The hierarchy is two levels deep, so one pass over the
 * org list is sufficient — members of a child org never gain access upward
 * or sideways.
 */
export function accessibleOrgIds(userOrgId: string, orgs: OrgNode[]): string[] {
  const ids = [userOrgId];
  for (const org of orgs) {
    if (org.parentId === userOrgId) {
      ids.push(org.id);
    }
  }
  return ids;
}
