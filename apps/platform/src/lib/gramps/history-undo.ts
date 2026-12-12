import { createHash, randomUUID } from 'node:crypto';
import { getPayload } from 'payload';
import config from '../../../payload.config';
import { withAdvisoryLock } from '@/lib/auth/advisory-lock';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import type { TreeAccess } from './broker';
import { openTreeCredential, sealTreeCredential } from './credentials';
import { HistoryError } from './history-access';
import { historyClasses, type GrampsTransaction, type UndoJob, type UndoPreview } from './history';
import { revisionLabel } from './history-view';
import type { GenealogyOperations } from './operations';

type Ticket = {
  purpose: 'history-undo-preview-v1';
  userId: string;
  treeId: string;
  transactionId: number;
  fingerprint: string;
  nonce: string;
  expires: number;
};
type JobTicket = {
  purpose: 'history-undo-job-v1';
  userId: string;
  treeId: string;
  transactionId: number;
  operationId: string;
  expires: number;
};
function fingerprint(transaction: GrampsTransaction) {
  return createHash('sha256').update(JSON.stringify(transaction)).digest('hex');
}
function read<T extends Ticket | JobTicket>(
  access: TreeAccess,
  value: string,
  purpose: T['purpose'],
  transactionId: number,
): T {
  try {
    if (!value || value.length > 6000) throw new Error();
    const ticket = JSON.parse(openTreeCredential(value));
    if (
      ticket.purpose !== purpose ||
      ticket.userId !== access.userId ||
      ticket.treeId !== access.productTreeId ||
      ticket.transactionId !== transactionId ||
      !Number.isFinite(ticket.expires) ||
      ticket.expires < Date.now()
    )
      throw new Error();
    return ticket;
  } catch {
    throw new HistoryError(
      403,
      'This undo reference has expired. Reopen the revision to review its current state.',
    );
  }
}
export function undoJobTicket(access: TreeAccess, transactionId: number, operationId: string) {
  return sealTreeCredential(
    JSON.stringify({
      purpose: 'history-undo-job-v1',
      userId: access.userId,
      treeId: access.productTreeId,
      transactionId,
      operationId,
      expires: Date.now() + 86_400_000,
    } satisfies JobTicket),
  );
}
async function conflicts(
  operations: GenealogyOperations,
  access: TreeAccess,
  transactionId: number,
  transaction: GrampsTransaction,
): Promise<UndoPreview> {
  const result = await operations.previewUndo(access, transactionId);
  if (
    result.transaction_id !== transactionId ||
    typeof result.can_undo_without_force !== 'boolean' ||
    !Number.isSafeInteger(result.total_changes) ||
    Number(result.total_changes) < 1 ||
    !Array.isArray(result.conflicts)
  )
    throw new HistoryError(502, 'Gramps could not provide a complete undo review.');
  const changes = transaction.changes || [];
  // Unknown primary classes cannot be faithfully reviewed by this interface.
  const unsupported = changes.some(
    (change) =>
      change.obj_class &&
      !Object.hasOwn(historyClasses, change.obj_class) &&
      change.obj_class !== '7' &&
      change.obj_class !== 'Reference' &&
      change.obj_class !== 'reference',
  );
  const reasons: Record<string, string> = {
    object_exists: 'A record with this identity already exists.',
    object_changed: 'This record changed after the revision.',
    check_failed: 'Its current state could not be verified.',
  };
  return {
    count: Number(result.total_changes),
    canUndo:
      result.can_undo_without_force === true && result.conflicts.length === 0 && !unsupported,
    conflicts: [
      ...result.conflicts.map(
        (value: { object_class?: string; handle?: string; conflict_type?: string }) => ({
          kind: value.object_class || 'Record',
          label: revisionLabel(
            value.object_class || 'Record',
            changes.find((change) => change.obj_handle === value.handle)?.new_data ||
              changes.find((change) => change.obj_handle === value.handle)?.old_data,
          ),
          reason: reasons[value.conflict_type || ''] || 'Its current state could not be verified.',
        }),
      ),
      ...(unsupported
        ? [
            {
              kind: 'Record',
              label: 'Unsupported revision entry',
              reason: 'This change cannot be reviewed safely in the product.',
            },
          ]
        : []),
    ],
  };
}
export async function previewUndo(
  operations: GenealogyOperations,
  access: TreeAccess,
  transactionId: number,
) {
  assertTreeCapability(access.role, 'administer');
  const transaction = await operations.getTransaction(access, transactionId, true);
  const preview = await conflicts(operations, access, transactionId, transaction);
  return {
    ...preview,
    ...(preview.canUndo
      ? {
          ticket: sealTreeCredential(
            JSON.stringify({
              purpose: 'history-undo-preview-v1',
              userId: access.userId,
              treeId: access.productTreeId,
              transactionId,
              fingerprint: fingerprint(transaction),
              nonce: randomUUID(),
              expires: Date.now() + 600_000,
            } satisfies Ticket),
          ),
        }
      : {}),
  };
}
function jobState(state: unknown, updatedAt?: string): UndoJob['state'] {
  if (state === 'complete' || state === 'failed' || state === 'uncertain') return state;
  if (state === 'dispatching' && updatedAt && Date.now() - Date.parse(updatedAt) > 120_000)
    return 'uncertain';
  return 'processing';
}
export async function latestUndoJob(
  access: TreeAccess,
  transactionId: number,
): Promise<UndoJob | undefined> {
  assertTreeCapability(access.role, 'administer');
  const payload = await getPayload({ config });
  const rows = await payload.find({
    collection: 'revision-operations',
    where: {
      and: [
        { treeId: { equals: access.productTreeId } },
        { actorUserId: { equals: access.userId } },
        { transactionId: { equals: transactionId } },
      ],
    },
    sort: '-createdAt',
    limit: 1,
    overrideAccess: true,
  });
  const item = rows.docs[0];
  return item
    ? {
        state: jobState(item.state, item.updatedAt),
        ticket: undoJobTicket(access, transactionId, String(item.id)),
      }
    : undefined;
}
export async function submitUndo(
  operations: GenealogyOperations,
  access: TreeAccess,
  transactionId: number,
  value: string,
): Promise<UndoJob> {
  assertTreeCapability(access.role, 'administer');
  const ticket = read<Ticket>(access, value, 'history-undo-preview-v1', transactionId);
  if (!/^[a-f0-9]{64}$/.test(ticket.fingerprint) || !/^[a-f0-9-]{36}$/.test(ticket.nonce))
    throw new HistoryError(403, 'Reopen the undo review.');
  const key = createHash('sha256').update(value).digest('hex');
  return withAdvisoryLock(`history-undo:${key}`, 'HISTORY_BUSY', async () => {
    const payload = await getPayload({ config });
    const existing = await payload.find({
      collection: 'revision-operations',
      where: { key: { equals: key } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0])
      return {
        state: jobState(existing.docs[0].state, existing.docs[0].updatedAt),
        ticket: undoJobTicket(access, transactionId, String(existing.docs[0].id)),
      };
    const transaction = await operations.getTransaction(access, transactionId, true);
    if (fingerprint(transaction) !== ticket.fingerprint)
      throw new HistoryError(409, 'This revision changed. Reopen it before undoing.');
    const preview = await conflicts(operations, access, transactionId, transaction);
    if (!preview.canUndo)
      throw new HistoryError(
        409,
        'Records changed after this revision. Undo was not submitted. Reopen the review to see conflicts.',
      );
    // Persist intent before dispatch. A lost response must never resubmit the same preview.
    const item = await payload.create({
      collection: 'revision-operations',
      overrideAccess: true,
      data: {
        key,
        treeId: access.productTreeId,
        actorUserId: access.userId,
        transactionId,
        state: 'dispatching',
      },
    });
    let state: UndoJob['state'] = 'uncertain';
    try {
      const result = await operations.undoTransaction(
        access,
        transactionId,
        `Undo revision ${transactionId}`,
      );
      const task = result?.task as { id?: string } | undefined;
      if (task?.id && /^[a-f0-9-]{36}$/.test(task.id)) {
        await payload.update({
          collection: 'revision-operations',
          id: item.id,
          overrideAccess: true,
          data: { state: 'processing', taskReference: sealTreeCredential(task.id) },
        });
        state = 'processing';
      } else if (Array.isArray(result)) {
        await payload.update({
          collection: 'revision-operations',
          id: item.id,
          overrideAccess: true,
          data: { state: 'complete' },
        });
        state = 'complete';
      } else throw new Error('Unexpected native undo response');
    } catch (error) {
      console.error('Undo dispatch outcome requires review', error);
      await payload.update({
        collection: 'revision-operations',
        id: item.id,
        overrideAccess: true,
        data: { state: 'uncertain' },
      });
    }
    return { state, ticket: undoJobTicket(access, transactionId, String(item.id)) };
  });
}
export async function checkUndo(
  operations: GenealogyOperations,
  access: TreeAccess,
  transactionId: number,
  value: string,
): Promise<UndoJob> {
  assertTreeCapability(access.role, 'administer');
  const ticket = read<JobTicket>(access, value, 'history-undo-job-v1', transactionId);
  if (!/^\d+$/.test(ticket.operationId))
    throw new HistoryError(403, 'Choose a valid undo operation.');
  const payload = await getPayload({ config });
  const item = await payload.findByID({
    collection: 'revision-operations',
    id: ticket.operationId,
    overrideAccess: true,
  });
  if (
    item.treeId !== access.productTreeId ||
    item.actorUserId !== access.userId ||
    item.transactionId !== transactionId
  )
    throw new HistoryError(403, 'This undo operation is unavailable.');
  let state = jobState(item.state, item.updatedAt);
  if (item.state === 'processing' && typeof item.taskReference === 'string') {
    const task = await operations.getTask(access, openTreeCredential(item.taskReference));
    if (task.state === 'SUCCESS') state = 'complete';
    else if (['FAILURE', 'REVOKED'].includes(String(task.state))) state = 'failed';
    else if (['failed', 'lost'].includes(String(task.status))) state = 'uncertain';
  }
  if (state !== 'processing' && state !== item.state)
    await payload.update({
      collection: 'revision-operations',
      id: item.id,
      overrideAccess: true,
      data: { state },
    });
  return { state, ticket: value };
}
