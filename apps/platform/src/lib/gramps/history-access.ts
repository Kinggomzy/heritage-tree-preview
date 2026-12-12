import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { canViewPrivateRecords } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from './broker';
import { GenealogyOperations } from './operations';

export class HistoryError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const historyResponse = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
export async function historyAccess(treeId: string) {
  const access = await resolveTreeAccess(treeId);
  if (!canViewPrivateRecords(access.role))
    throw new HistoryError(
      403,
      'Change history requires private-record access because older revisions can contain private details.',
    );
  return {
    access,
    operations: new GenealogyOperations(new SyncTokenGrampsBroker(async () => access.syncToken)),
  };
}
export function historyId(value: string) {
  const id = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1)
    throw new HistoryError(422, 'Choose a valid revision.');
  return id;
}
export function historyFailure(error: unknown) {
  if (error instanceof HistoryError) return historyResponse({ error: error.message }, error.status);
  const code = error instanceof Error ? error.message : '';
  if (code === 'AUTH_REQUIRED')
    return historyResponse({ error: 'Sign in to view change history.' }, 401);
  if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
    return historyResponse(
      { error: 'Your current account or role cannot perform this history action.' },
      403,
    );
  if (code === 'TREE_BROKER_NOT_READY')
    return historyResponse({ error: 'This tree is still being prepared.' }, 409);
  if (code === 'HISTORY_BUSY')
    return historyResponse(
      { error: 'This undo is being submitted. Check its status before trying again.' },
      409,
    );
  if (code === 'Gramps request failed: 404')
    return historyResponse({ error: 'This revision is no longer available.' }, 404);
  console.error('History operation failed', error);
  return historyResponse({ error: 'History is unavailable. Please try again.' }, 502);
}
