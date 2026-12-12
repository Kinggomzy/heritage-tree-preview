import {
  historyAccess,
  historyId,
  HistoryError,
  historyFailure,
  historyResponse,
} from '@/lib/gramps/history-access';
import { previewUndo, submitUndo, checkUndo } from '@/lib/gramps/history-undo';
import { assertTreeCapability } from '@/lib/auth/capabilities';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ treeId: string; transactionId: string }> },
) {
  try {
    if (
      request.headers.get('origin') !== new URL(process.env.APP_URL!).origin ||
      !request.headers.get('content-type')?.toLowerCase().startsWith('application/json')
    )
      throw new HistoryError(403, 'Submit undo actions from this application.');
    const { treeId, transactionId } = await params;
    const id = historyId(transactionId);
    const { access, operations } = await historyAccess(treeId);
    assertTreeCapability(access.role, 'administer');
    const body = await request.json().catch(() => null);
    if (body?.action === 'preview')
      return historyResponse({ preview: await previewUndo(operations, access, id) });
    if (body?.action === 'undo' && body.confirmed === true && typeof body.ticket === 'string')
      return historyResponse({ job: await submitUndo(operations, access, id, body.ticket) });
    if (body?.action === 'check' && typeof body.ticket === 'string')
      return historyResponse({ job: await checkUndo(operations, access, id, body.ticket) });
    throw new HistoryError(422, 'Review this revision and confirm undo before submitting.');
  } catch (error) {
    return historyFailure(error);
  }
}
