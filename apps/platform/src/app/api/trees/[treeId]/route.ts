import { deleteTreeProfileData } from '@/lib/profile/server';
import { disableTree } from '@/lib/gramps/provisioning';
import config from '../../../../../payload.config';
import { getPayload } from 'payload';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth/server';
import { transferTreeOwnership } from '@/lib/trees/ownership';
import { resolveSubscriptionLimits } from '@/lib/subscriptions/entitlements';
import { recordProductActivity } from '@/lib/activity/record';
import { validateTreeLifecycleCommand } from '@/lib/trees/lifecycle';
import { assertActiveProductUser } from '@/lib/auth/tree-access';

type RouteContext = { params: Promise<{ treeId: string }> };

async function getOwnedTree(treeId: string) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session)
    return { error: NextResponse.json({ error: 'Sign in to manage this tree.' }, { status: 401 }) };
  try {
    await assertActiveProductUser(session.user.id);
  } catch {
    return { error: NextResponse.json({ error: 'This account is suspended.' }, { status: 403 }) };
  }

  const payload = await getPayload({ config });
  try {
    const tree = await payload.findByID({
      collection: 'family-trees',
      id: treeId,
      overrideAccess: true,
    });
    if (tree.ownerUserId !== session.user.id)
      return {
        error: NextResponse.json({ error: 'Only the tree owner can do that.' }, { status: 403 }),
      };
    return { payload, requestHeaders, tree };
  } catch {
    return { error: NextResponse.json({ error: 'Tree not found.' }, { status: 404 }) };
  }
}

export async function GET(_request: Request, context: RouteContext) {
  const result = await getOwnedTree((await context.params).treeId);
  if ('error' in result) return result.error;
  const members = await auth.api.listMembers({
    headers: result.requestHeaders,
    query: { organizationId: result.tree.organizationId },
  });
  return NextResponse.json(
    {
      tree: { id: String(result.tree.id), name: result.tree.name, status: result.tree.status },
      members: members.members
        .filter((member) => member.userId !== result.tree.ownerUserId)
        .map((member) => ({
          userId: member.userId,
          name: member.user.name,
          email: member.user.email,
        })),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  const { treeId } = await context.params;
  const result = await getOwnedTree(treeId);
  if ('error' in result) return result.error;
  if (result.tree.status === 'suspended')
    return NextResponse.json(
      { error: 'This tree is suspended by the platform. Contact support to restore access.' },
      { status: 403 },
    );

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
    name?: unknown;
    newOwnerUserId?: unknown;
  } | null;
  const action = body?.action;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (action === 'rename') {
    try {
      validateTreeLifecycleCommand({ action, name });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'Invalid tree name.' },
        { status: 422 },
      );
    }
    const tree = await result.payload.update({
      collection: 'family-trees',
      id: treeId,
      data: { name },
      overrideAccess: true,
    });
    return NextResponse.json({ id: tree.id, name: tree.name, status: tree.status });
  }

  if (action === 'archive' || action === 'restore') {
    if (action === 'restore' && result.tree.status !== 'archived')
      return NextResponse.json(
        { error: 'Only an archived tree can be restored by its owner.' },
        { status: 409 },
      );
    const status = action === 'archive' ? 'archived' : 'active';
    const tree = await result.payload.update({
      collection: 'family-trees',
      id: treeId,
      data: { status },
      overrideAccess: true,
    });
    return NextResponse.json({ id: tree.id, name: tree.name, status: tree.status });
  }

  if (action === 'transfer-owner') {
    const newOwnerUserId =
      typeof body?.newOwnerUserId === 'string' ? body.newOwnerUserId.trim() : '';
    try {
      validateTreeLifecycleCommand({ action, newOwnerUserId });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'A new owner is required.' },
        { status: 422 },
      );
    }
    const members = await auth.api.listMembers({
      headers: result.requestHeaders,
      query: { organizationId: result.tree.organizationId },
    });
    const incomingOwner = members.members.find((member) => member.userId === newOwnerUserId);
    if (!incomingOwner)
      return NextResponse.json(
        { error: 'The new owner must already belong to this workspace.' },
        { status: 422 },
      );
    if (newOwnerUserId === result.tree.ownerUserId)
      return NextResponse.json({ error: 'Choose another workspace member.' }, { status: 422 });
    try {
      const limits = await resolveSubscriptionLimits(result.payload, newOwnerUserId);
      const tree = await transferTreeOwnership(
        treeId,
        result.tree.ownerUserId,
        newOwnerUserId,
        limits,
      );
      recordProductActivity({
        action: 'tree.ownership.transferred',
        targetType: 'tree',
        targetId: treeId,
        actorUserId: result.tree.ownerUserId,
        treeId,
        metadata: { newOwnerUserId },
      });
      return NextResponse.json(tree);
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (
        [
          'OWNERSHIP_CHANGED',
          'OWNER_UNAVAILABLE',
          'OWNER_ALLOWANCE',
          'OWNER_ALLOWANCE_BUSY',
        ].includes(code)
      )
        return NextResponse.json(
          {
            error:
              code === 'OWNER_ALLOWANCE'
                ? 'The selected selected plan cannot support this tree and its collaborators.'
                : 'Ownership or membership changed, or an account is unavailable. Reload settings before trying again.',
          },
          { status: 409 },
        );
      console.error('Tree ownership transfer failed', error);
      return NextResponse.json(
        { error: 'Ownership could not be transferred. Reload settings before trying again.' },
        { status: 502 },
      );
    }
  }

  return NextResponse.json({ error: 'Unsupported tree action.' }, { status: 422 });
}

export async function DELETE(request: Request, context: RouteContext) {
  const { treeId } = await context.params;
  const result = await getOwnedTree(treeId);
  if ('error' in result) return result.error;

  const body = (await request.json().catch(() => null)) as { confirmName?: unknown } | null;
  const confirmName = typeof body?.confirmName === 'string' ? body.confirmName.trim() : '';
  try {
    validateTreeLifecycleCommand({
      action: 'delete',
      ownerConfirmed: confirmName === result.tree.name,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Confirmation is required.' },
      { status: 422 },
    );
  }

  try {
    await disableTree(result.tree.grampsTreeId);
  } catch (error) {
    console.error('Tree could not be disabled in Gramps', error);
    return NextResponse.json(
      { error: 'The tree could not be deleted. Please try again.' },
      { status: 502 },
    );
  }
  await deleteTreeProfileData(treeId);
  await result.payload.delete({ collection: 'family-trees', id: treeId, overrideAccess: true });
  await auth.api.deleteOrganization({
    headers: result.requestHeaders,
    body: { organizationId: result.tree.organizationId },
  });
  return NextResponse.json({ deleted: true });
}
