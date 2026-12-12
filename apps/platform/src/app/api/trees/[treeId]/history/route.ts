import { hasTreeCapability } from '@/lib/auth/capabilities';
import {
  historyAccess,
  historyFailure,
  HistoryError,
  historyResponse,
} from '@/lib/gramps/history-access';
import { historyClasses, type HistoryClass } from '@/lib/gramps/history';
import { historyEntry, objectHistoryEntry } from '@/lib/gramps/history-view';

export async function GET(request: Request, { params }: { params: Promise<{ treeId: string }> }) {
  try {
    const { access, operations } = await historyAccess((await params).treeId);
    const query = new URL(request.url).searchParams;
    const kind = query.get('class'),
      handle = query.get('handle');
    const page = Number(query.get('page') || 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
      throw new HistoryError(422, 'Choose a valid history page.');
    if (
      Boolean(kind) !== Boolean(handle) ||
      (kind &&
        (!Object.hasOwn(historyClasses, kind) || !/^[a-zA-Z0-9_-]{1,128}$/.test(handle || '')))
    )
      throw new HistoryError(422, 'Choose a valid record history.');
    const options = { page, pageSize: 25, sort: '-id' as const };
    const history =
      kind && handle
        ? (await operations.objectHistory(access, kind as HistoryClass, handle, options)).map(
            objectHistoryEntry,
          )
        : (await operations.listHistory(access, options)).map(historyEntry);
    return historyResponse({
      history,
      page,
      hasMore: history.length === 25,
      canUndo: hasTreeCapability(access.role, 'administer'),
      scope: kind ? { kind, handle } : null,
    });
  } catch (error) {
    return historyFailure(error);
  }
}
