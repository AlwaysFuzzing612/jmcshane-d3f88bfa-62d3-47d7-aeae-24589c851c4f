import { OrganizationSummary } from './organizations';
import { RoleName } from './roles';

/**
 * The authenticated user as seen by request handlers and the dashboard.
 * Hydrated server-side from the JWT subject; never trusted from the client.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  role: RoleName;
  roleLevel: number;
  organization: OrganizationSummary;
  permissions: string[];
}
