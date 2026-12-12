import { hasTreeCapability } from '@/lib/auth/capabilities';
import {
  historyAccess,
  historyId,
  historyFailure,
  historyResponse,
} from '@/lib/gramps/history-access';
import { historyEntry, revisionChanges } from '@/lib/gramps/history-view';
import { latestUndoJob } from '@/lib/gramps/history-undo';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ treeId: string; transactionId: string }> },
) {
  try {
    const { treeId, transactionId } = await params;
    const id = historyId(transactionId);
    const { access, operations } = await historyAccess(treeId);
    const transaction = await operations.getTransaction(access, id, true);
    const canUndo = hasTreeCapability(access.role, 'administer');
    return historyResponse({
      revision: {
        ...historyEntry(transaction),
        changes: revisionChanges(treeId, transaction.changes || []),
        canUndo,
        ...(canUndo ? { undoJob: await latestUndoJob(access, id) } : {}),
      },
    });
  } catch (error) {
    return historyFailure(error);
  }
}
