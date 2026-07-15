import { accessibleOrgIds, OrgNode } from './org-scope';

describe('accessibleOrgIds', () => {
  const orgs: OrgNode[] = [
    { id: 'hq', parentId: null },
    { id: 'labs', parentId: 'hq' },
    { id: 'field-ops', parentId: 'hq' },
    { id: 'rival-hq', parentId: null },
    { id: 'rival-labs', parentId: 'rival-hq' },
  ];

  it('gives parent-org members their org and its children', () => {
    expect(accessibleOrgIds('hq', orgs).sort()).toEqual([
      'field-ops',
      'hq',
      'labs',
    ]);
  });

  it('limits child-org members to their own org', () => {
    expect(accessibleOrgIds('labs', orgs)).toEqual(['labs']);
  });

  it('never leaks sibling organizations', () => {
    expect(accessibleOrgIds('labs', orgs)).not.toContain('field-ops');
  });

  it('never crosses to unrelated hierarchies', () => {
    const reachable = accessibleOrgIds('hq', orgs);
    expect(reachable).not.toContain('rival-hq');
    expect(reachable).not.toContain('rival-labs');
  });

  it('handles an org with no children and no siblings', () => {
    expect(accessibleOrgIds('rival-labs', orgs)).toEqual(['rival-labs']);
  });
});
