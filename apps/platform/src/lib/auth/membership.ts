import type { TreeRole } from '@/lib/gramps/broker';

export type Membership = {
  userId: string;
  treeId: string;
  role: TreeRole;
  status: 'active' | 'invited' | 'suspended';
};

export function canManageTree(role: TreeRole): boolean {
  return role === 'owner' || role === 'administrator';
}
