import { withAdvisoryLock } from './advisory-lock';

export function withOrganizationLock<T>(
  organizationId: string,
  operation: () => Promise<T>,
): Promise<T> {
  return withAdvisoryLock(`tree-membership:${organizationId}`, 'MEMBERSHIP_BUSY', operation);
}
