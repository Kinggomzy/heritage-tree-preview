import type { TreeRole } from '@/lib/gramps/broker';

export const treeCapabilities = [
  'read',
  'edit',
  'delete',
  'export',
  'import',
  'media',
  'administer',
  'manageMembers',
  'transferOwnership',
  'viewPrivate',
] as const;

export type TreeCapability = (typeof treeCapabilities)[number];

const capabilitiesByRole: Record<TreeRole, readonly TreeCapability[]> = {
  owner: treeCapabilities,
  administrator: [
    'read',
    'edit',
    'delete',
    'export',
    'import',
    'media',
    'administer',
    'manageMembers',
    'viewPrivate',
  ],
  editor: ['read', 'edit', 'delete', 'media', 'viewPrivate'],
  contributor: ['read', 'edit', 'media', 'viewPrivate'],
  viewer: ['read'],
  guest: ['read'],
};

export function hasTreeCapability(role: TreeRole, capability: TreeCapability) {
  return capabilitiesByRole[role].includes(capability);
}

export function assertTreeCapability(role: TreeRole, capability: TreeCapability) {
  if (!hasTreeCapability(role, capability))
    throw new Error(`The ${role} role cannot ${capability} this tree.`);
}

/** Writing roles share Gramps' private-record access; viewers use a Guest session. */
export function canViewPrivateRecords(role: TreeRole) {
  return hasTreeCapability(role, 'viewPrivate');
}

/** Owners are the only role allowed to alter or remove other owners. */
export function canChangeMemberRole(actor: TreeRole, target: TreeRole, next: TreeRole) {
  if (actor === 'owner') return true;
  return target !== 'owner' && next !== 'owner' && hasTreeCapability(actor, 'manageMembers');
}
