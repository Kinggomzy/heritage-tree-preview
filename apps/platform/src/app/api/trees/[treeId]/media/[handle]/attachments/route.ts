import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };
const attachableTypes = new Set(['person', 'family', 'event', 'place', 'source', 'citation']);

export async function POST(request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      type?: unknown;
      recordHandle?: unknown;
    } | null;
    const type =
      typeof body?.type === 'string' && attachableTypes.has(body.type)
        ? (body.type as 'person' | 'family' | 'event' | 'place' | 'source' | 'citation')
        : undefined;
    const recordHandle = typeof body?.recordHandle === 'string' ? body.recordHandle : '';
    if (!type || !recordHandle)
      return NextResponse.json(
        { error: 'Choose a record type and record to attach.' },
        { status: 422 },
      );
    const access = await resolveTreeAccess(treeId);
    const record = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).attachMedia(access, type, recordHandle, handle);
    return NextResponse.json({ record });
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to attach media.' }, { status: 401 });
    if (
      error instanceof Error &&
      (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not permit attaching media.' },
        { status: 403 },
      );
    if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
      return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
    console.error('Media attachment failed', error);
    return NextResponse.json(
      { error: 'The media attachment could not be saved.' },
      { status: 502 },
    );
  }
}
