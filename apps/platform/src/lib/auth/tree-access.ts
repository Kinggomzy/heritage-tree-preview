import config from '../../../payload.config';
import { getPayload } from 'payload';
import { headers } from 'next/headers';

import { auth } from '@/lib/auth/server';
import { openTreeCredential } from '@/lib/gramps/credentials';
import type { TreeAccess, TreeRole } from '@/lib/gramps/broker';
import { canViewPrivateRecords } from './capabilities';
import {
  parseTreeServiceCredentials,
  registerTreeServiceCredentials,
} from '@/lib/gramps/service-login';

export type ResolvedTreeAccess = TreeAccess & { syncToken: string };

export async function assertActiveProductUser(userId: string) {
  const payload = await getPayload({ config });
  const access = await payload.find({
    collection: 'product-access',
    where: { userId: { equals: userId } },
    limit: 1,
    overrideAccess: true,
  });
  if (access.docs[0]?.status === 'suspended') throw new Error('ACCOUNT_SUSPENDED');
}

/**
 * Maps Better Auth organisation roles to the product's narrower genealogy roles.
 * Legacy regular members remain viewers. Explicit writing roles follow native
 * Gramps privacy semantics, disclosed before granting the role.
 */
function toTreeRole(organizationRole: string | undefined, isTreeOwner: boolean): TreeRole {
  if (isTreeOwner) return 'owner';
  if (organizationRole === 'admin') return 'administrator';
  if (organizationRole === 'editor') return 'editor';
  if (organizationRole === 'contributor') return 'contributor';
  return 'viewer';
}

export async function resolveTreeAccess(treeId: string): Promise<ResolvedTreeAccess> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) throw new Error('AUTH_REQUIRED');
  await assertActiveProductUser(session.user.id);

  const payload = await getPayload({ config });
  // Unknown trees and non-members must look the same to the caller: access denied.
  let tree;
  let members;
  try {
    tree = await payload.findByID({ collection: 'family-trees', id: treeId, overrideAccess: true });
    members = await auth.api.listMembers({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
  } catch (error) {
    const status = (error as { status?: unknown }).status;
    if (status === 403 || status === 'FORBIDDEN' || status === 404 || status === 'NOT_FOUND')
      throw new Error('TREE_ACCESS_DENIED');
    throw error;
  }
  const membership = members.members.find((member) => member.userId === session.user.id);
  if (!membership) throw new Error('TREE_ACCESS_DENIED');
  if (tree.status !== 'active') throw new Error('TREE_ACCESS_DENIED');
  if (!tree.grampsSyncToken && !tree.grampsServiceCredentials)
    throw new Error('TREE_BROKER_NOT_READY');

  const access = {
    productTreeId: String(tree.id),
    grampsTreeId: tree.grampsTreeId,
    userId: session.user.id,
    role: toTreeRole(membership.role, tree.ownerUserId === session.user.id),
    syncToken: tree.grampsSyncToken ? openTreeCredential(tree.grampsSyncToken) : '',
  };
  if (tree.grampsServiceCredentials) {
    const accounts = parseTreeServiceCredentials(openTreeCredential(tree.grampsServiceCredentials));
    registerTreeServiceCredentials(
      access,
      canViewPrivateRecords(access.role) ? accounts.owner : accounts.public,
    );
  } else if (!canViewPrivateRecords(access.role)) {
    // Legacy owner sync tokens contain ViewPrivate. A restricted user must not
    // receive data through that backend session, including nested private fields.
    throw new Error('TREE_BROKER_NOT_READY');
  }
  return access;
}
