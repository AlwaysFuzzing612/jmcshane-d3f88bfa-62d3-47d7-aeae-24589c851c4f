export interface OrganizationSummary {
  id: string;
  name: string;
  /** Null for top-level organizations. The hierarchy is two levels deep. */
  parentId: string | null;
}
