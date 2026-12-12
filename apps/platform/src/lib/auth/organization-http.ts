// Product membership mutations go through tree-scoped endpoints so allowance,
// suspension, private-access acknowledgement and owner rules cannot be bypassed
// by calling the underlying organization plugin directly. Internal auth.api
// calls retain Better Auth's own authentication/authorization and hooks.
const browserOperations = new Set([
  'list',
  'get-full-organization',
  'get-active-member',
  'get-active-member-role',
  'set-active',
  'get-invitation',
  'list-user-invitations',
  'has-permission',
]);
export function organizationHttpAllowed(request: Request) {
  let path: string;
  try {
    path = decodeURIComponent(new URL(request.url).pathname).replace(/\/+$/, '');
  } catch {
    return false;
  }
  const prefix = '/api/auth/organization/';
  return !path.startsWith(prefix) || browserOperations.has(path.slice(prefix.length));
}
