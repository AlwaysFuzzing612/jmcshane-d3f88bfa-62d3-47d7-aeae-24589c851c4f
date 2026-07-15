export enum AuditOutcome {
  Allowed = 'allowed',
  Denied = 'denied',
}

export interface AuditEntryDto {
  id: string;
  actorId: string | null;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: AuditOutcome;
  detail: string | null;
  createdAt: string;
}

export interface AuditLogPage {
  entries: AuditEntryDto[];
  total: number;
  page: number;
  pageSize: number;
}
