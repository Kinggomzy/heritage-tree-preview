import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';

type RouteContext = { params: Promise<{ treeId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const relationshipTypes = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).relationshipTypes(access);
    return NextResponse.json({ relationshipTypes });
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to use this tree.' }, { status: 401 });
    if (error instanceof Error && error.message === 'TREE_ACCESS_DENIED')
      return NextResponse.json({ error: 'You do not have access to this tree.' }, { status: 403 });
    if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
      return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
    console.error('Relationship type lookup failed', error);
    return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
  }
}
