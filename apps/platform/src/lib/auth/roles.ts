import type { TreeRole } from '@/lib/gramps/broker';

export const treeRoles: readonly TreeRole[] = [
  'owner',
  'administrator',
  'editor',
  'contributor',
  'viewer',
  'guest',
];

export const grampsRoleByTreeRole: Record<TreeRole, string> = {
  owner: 'Owner',
  administrator: 'Editor',
  editor: 'Editor',
  contributor: 'Editor',
  viewer: 'Guest',
  guest: 'Guest',
};

export function canInvite(role: TreeRole): boolean {
  return role === 'owner' || role === 'administrator';
}
