import { authPool } from '../auth/server';
import type { PlanLimits } from '../subscriptions/limits';

/**
 * One database transaction spans the product and Better Auth ownership records.
 * These are the pinned Payload/Better Auth physical table names, not genealogy
 * tables. Keep this boundary aligned when either product schema is migrated.
 */
export async function transferTreeOwnership(
  treeId: string,
  actorId: string,
  incomingId: string,
  limits: PlanLimits,
) {
  const connection = await authPool.connect();
  try {
    await connection.query('BEGIN');
    const allowanceLock = await connection.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_xact_lock(hashtext('tree-allowance:' || $1)) AS locked",
      [incomingId],
    );
    if (!allowanceLock.rows[0].locked) throw new Error('OWNER_ALLOWANCE_BUSY');
    const current = await connection.query<{
      id: number;
      name: string;
      organization_id: string;
      owner_user_id: string;
      status: string;
      limit_overrides_collaborators: string | null;
    }>(
      'SELECT id,name,organization_id,owner_user_id,status,limit_overrides_collaborators FROM family_trees WHERE id=$1 FOR UPDATE',
      [treeId],
    );
    const tree = current.rows[0];
    if (!tree || tree.owner_user_id !== actorId || tree.status === 'suspended')
      throw new Error('OWNERSHIP_CHANGED');
    const members = await connection.query<{ userId: string }>(
      'SELECT "userId" FROM member WHERE "organizationId"=$1 FOR UPDATE',
      [tree.organization_id],
    );
    if (
      !members.rows.some((member) => member.userId === actorId) ||
      !members.rows.some((member) => member.userId === incomingId) ||
      actorId === incomingId
    )
      throw new Error('OWNERSHIP_CHANGED');
    const user = await connection.query(
      'SELECT id FROM "user" WHERE id=$1 AND "emailVerified"=true',
      [incomingId],
    );
    const suspended = await connection.query(
      "SELECT id FROM product_access WHERE user_id IN ($1,$2) AND status='suspended'",
      [actorId, incomingId],
    );
    if (!user.rowCount || suspended.rowCount) throw new Error('OWNER_UNAVAILABLE');
    const owned = await connection.query<{ count: string }>(
      'SELECT count(*) FROM family_trees WHERE owner_user_id=$1',
      [incomingId],
    );
    const collaborators =
      tree.limit_overrides_collaborators === null
        ? limits.collaboratorLimit
        : Number(tree.limit_overrides_collaborators);
    if (Number(owned.rows[0].count) >= limits.treeLimit || members.rows.length - 1 > collaborators)
      throw new Error('OWNER_ALLOWANCE');
    await connection.query(
      'UPDATE member SET role=\'admin\' WHERE "organizationId"=$1 AND ("userId"=$2 OR role=\'owner\')',
      [tree.organization_id, actorId],
    );
    await connection.query(
      'UPDATE member SET role=\'owner\' WHERE "organizationId"=$1 AND "userId"=$2',
      [tree.organization_id, incomingId],
    );
    await connection.query(
      'UPDATE family_trees SET owner_user_id=$1, updated_at=now() WHERE id=$2',
      [incomingId, tree.id],
    );
    await connection.query('COMMIT');
    return { id: tree.id, name: tree.name, ownerUserId: incomingId };
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally {
    connection.release();
  }
}
