import { headers } from 'next/headers';
import { getPayload } from 'payload';
import config from '../../../../../payload.config';
import { auth, authPool } from '@/lib/auth/server';
import { assertActiveProductUser } from '@/lib/auth/tree-access';
import { resolveSubscriptionLimits } from '@/lib/subscriptions/entitlements';
import { recordProductActivity } from '@/lib/activity/record';
import { memberRoleLabel } from '@/lib/auth/member-roles';

type Context = { params: Promise<{ id: string }> };
async function resolve(id: string) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) throw new Error('AUTH_REQUIRED');
  if (!session.user.emailVerified) throw new Error('VERIFY_REQUIRED');
  await assertActiveProductUser(session.user.id);
  const invitation = await auth.api.getInvitation({ headers: requestHeaders, query: { id } });
  const payload = await getPayload({ config });
  const trees = await payload.find({
    collection: 'family-trees',
    where: { organizationId: { equals: invitation.organizationId } },
    limit: 1,
    overrideAccess: true,
  });
  const tree = trees.docs[0];
  if (!tree || tree.status !== 'active') throw new Error('TREE_UNAVAILABLE');
  await assertActiveProductUser(tree.ownerUserId);
  return { requestHeaders, session, invitation, payload, tree };
}
function failure(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code === 'AUTH_REQUIRED')
    return Response.json(
      { error: 'Sign in with the invited email address to continue.', signInRequired: true },
      { status: 401 },
    );
  if (code === 'VERIFY_REQUIRED')
    return Response.json(
      { error: 'Verify your email address before accepting this invitation.' },
      { status: 403 },
    );
  if (code === 'ACCOUNT_SUSPENDED' || code === 'TREE_UNAVAILABLE')
    return Response.json(
      {
        error: 'This workspace or account is currently unavailable. Contact its owner or support.',
      },
      { status: 403 },
    );
  return Response.json(
    { error: 'This invitation is unavailable, expired or belongs to another email address.' },
    { status: 404 },
  );
}
export async function GET(_request: Request, context: Context) {
  try {
    const { tree, invitation } = await resolve((await context.params).id);
    return Response.json(
      {
        treeName: tree.name,
        role: memberRoleLabel(invitation.role),
        expiresAt: invitation.expiresAt,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(_request: Request, context: Context) {
  let connection;
  let locked = false;
  let lockKey = '';
  try {
    const id = (await context.params).id;
    const initial = await resolve(id);
    lockKey = `tree-membership:${initial.tree.organizationId}`;
    connection = await authPool.connect();
    // Nonblocking acquisition avoids starving the auth connection pool when
    // many recipients accept invitations for the same tree at once.
    const lock = await connection.query<{ locked: boolean }>(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS locked',
      [lockKey],
    );
    locked = lock.rows[0].locked;
    if (!locked)
      return Response.json(
        { error: 'Another membership change is finishing. Please try again.' },
        { status: 409 },
      );
    const { tree, invitation, session, payload, requestHeaders } = await resolve(id);
    const limits = await resolveSubscriptionLimits(payload, tree.ownerUserId);
    const collaboratorLimit = tree.limitOverrides?.collaborators ?? limits.collaboratorLimit;
    const authContext = await auth.$context;
    const members = await authContext.adapter.findMany<{ userId: string }>({
      model: 'member',
      where: [{ field: 'organizationId', value: tree.organizationId }],
    });
    if (
      !members.some((member) => member.userId === session.user.id) &&
      members.filter((member) => member.userId !== tree.ownerUserId).length >= collaboratorLimit
    )
      return Response.json(
        {
          error:
            'This tree has reached its collaborator allowance. Ask the owner to make room or update their plan.',
        },
        { status: 409 },
      );
    await auth.api.acceptInvitation({
      headers: requestHeaders,
      body: { invitationId: invitation.id },
    });
    recordProductActivity({
      action: 'tree.invitation.accepted',
      targetType: 'invitation',
      targetId: invitation.id,
      actorUserId: session.user.id,
      treeId: String(tree.id),
    });
    return Response.json({ treeId: String(tree.id) });
  } catch (error) {
    return failure(error);
  } finally {
    if (connection) {
      try {
        if (locked) await connection.query('SELECT pg_advisory_unlock(hashtext($1))', [lockKey]);
      } catch {
        connection.release(true);
        connection = undefined;
      } finally {
        connection?.release();
      }
    }
  }
}
