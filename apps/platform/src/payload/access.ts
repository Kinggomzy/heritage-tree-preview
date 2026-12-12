import type { Access, FieldAccess } from 'payload';

type AdminUser = { role?: string; accountStatus?: string } | null | undefined;

export function isActiveSuperadmin(user: unknown): boolean {
  const principal = user && typeof user === 'object' ? (user as AdminUser) : null;
  return principal?.role === 'superadmin' && principal?.accountStatus !== 'suspended';
}

export const superadminOnly: Access = ({ req }) => isActiveSuperadmin(req.user as AdminUser);

export const publishedOrSuperadmin: Access = ({ req }) =>
  isActiveSuperadmin(req.user as AdminUser) ? true : { _status: { equals: 'published' } };

export const authenticated: Access = ({ req }) =>
  Boolean(req.user) && req.user?.accountStatus !== 'suspended';

export const superadminField: FieldAccess = ({ req }) => isActiveSuperadmin(req.user as AdminUser);
