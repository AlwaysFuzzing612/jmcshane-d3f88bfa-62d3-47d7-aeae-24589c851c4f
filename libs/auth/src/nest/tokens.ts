import { AuthenticatedUser } from '@taskhive/data';

/**
 * Supplied by the host application so the guards stay decoupled from any
 * particular persistence layer.
 */
export const AUTH_USER_LOADER = 'AUTH_USER_LOADER';

export interface AuthUserLoader {
  loadById(userId: string): Promise<AuthenticatedUser | null>;
}

export const AUTH_AUDIT_SINK = 'AUTH_AUDIT_SINK';

export interface DeniedAccessEvent {
  actor: AuthenticatedUser;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  detail?: string;
}

export interface AuthAuditSink {
  denied(event: DeniedAccessEvent): Promise<void> | void;
}
