import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';

function privateJson(body: unknown, options: ResponseInit = {}) {
  const headers = new Headers(options.headers);
  headers.set('Cache-Control', 'private, no-store');
  return NextResponse.json(body, { ...options, headers });
}

export async function GET(request: Request, { params }: { params: Promise<{ treeId: string }> }) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const query = searchParams.get('q')?.trim() ?? '';
    const page = Number(searchParams.get('page') ?? '1');
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000)
      return privateJson({ error: 'Choose a valid search page.' }, { status: 422 });
    if (!query) return privateJson({ results: [] });
    const { treeId } = await params;
    const access = await resolveTreeAccess(treeId);
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const matches = await operations.search(access, query, { page, pageSize: 50 });
    const checked = await Promise.all(
      matches.map(async (match) => {
        try {
          // Resolve the authoritative record: indexed search metadata can be stale or omit privacy.
          const record =
            match.object_type === 'person'
              ? await operations.getPerson(access, match.handle)
              : match.object_type === 'family'
                ? await operations.getFamily(access, match.handle)
                : match.object_type === 'event'
                  ? await operations.getEvent(access, match.handle)
                  : match.object_type === 'place'
                    ? await operations.getPlace(access, match.handle)
                    : match.object_type === 'source'
                      ? await operations.getSource(access, match.handle)
                      : match.object_type === 'citation'
                        ? await operations.getCitation(access, match.handle)
                        : null;
          if (!record || !canReadRecord(access.role, record)) return null;
          // Build labels only from the authorized record, never indexed snippets or linked objects.
          const value = record as Record<string, unknown>;
          const primary = value.primary_name as
            | { first_name?: string; surname_list?: Array<{ surname?: string }> }
            | undefined;
          const personName = [
            primary?.first_name,
            ...(primary?.surname_list ?? []).map((item) => item.surname),
          ]
            .filter(Boolean)
            .join(' ');
          const placeName =
            value.name && typeof value.name === 'object'
              ? (value.name as { value?: unknown }).value
              : undefined;
          const label =
            match.object_type === 'person'
              ? personName
              : [value.title, value.description, placeName, value.gramps_id].find(
                  (item) => typeof item === 'string' && item.trim(),
                );
          return {
            handle: match.handle,
            object_type: match.object_type,
            label: typeof label === 'string' && label ? label : `${match.object_type} record`,
          };
        } catch (error) {
          // Deleted or newly private indexed records must not break other authorized results.
          if (error instanceof Error && error.message === 'Gramps request failed: 404') return null;
          throw error;
        }
      }),
    );
    const results = checked.filter((match) => match !== null);
    return privateJson({ results, page, hasMore: matches.length === 50 });
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return privateJson({ error: 'Sign in to search this tree.' }, { status: 401 });
    if (
      error instanceof Error &&
      (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
        error.message.includes('role cannot'))
    )
      return privateJson({ error: 'You do not have access to this tree.' }, { status: 403 });
    console.error('Tree search failed', error);
    return privateJson({ error: 'Search is unavailable.' }, { status: 502 });
  }
}
