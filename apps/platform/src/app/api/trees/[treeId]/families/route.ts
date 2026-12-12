import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord, visibleRecords } from '@/lib/gramps/privacy';

type RouteContext = { params: Promise<{ treeId: string }> };

function failure(error: unknown) {
  if (error instanceof Error && error.message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to use this tree.' }, { status: 401 });
  if (error instanceof Error && error.message === 'TREE_ACCESS_DENIED')
    return NextResponse.json({ error: 'You do not have access to this tree.' }, { status: 403 });
  if (error instanceof Error && error.message === 'ACCOUNT_SUSPENDED')
    return NextResponse.json({ error: 'This account is suspended.' }, { status: 403 });
  if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
    return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
  if (error instanceof Error && error.message.includes('role cannot'))
    return NextResponse.json({ error: 'Your role does not permit that change.' }, { status: 403 });
  console.error('Family operation failed', error);
  return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const families = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).listFamilies(access);
    return NextResponse.json(
      {
        families: visibleRecords(access.role, families),
        capabilities: { edit: hasTreeCapability(access.role, 'edit') },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const family = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!family || Array.isArray(family))
      return NextResponse.json({ error: 'A family record is required.' }, { status: 422 });
    const access = await resolveTreeAccess((await context.params).treeId);
    assertTreeCapability(access.role, 'edit');
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const parents = [family.father_handle, family.mother_handle].filter(
      (value) => value !== undefined && value !== '',
    );
    if (
      parents.some((value) => typeof value !== 'string') ||
      (parents.length === 2 && parents[0] === parents[1])
    )
      return NextResponse.json(
        { error: 'Choose different people for the two parent positions.' },
        { status: 422 },
      );
    if (family.child_ref_list !== undefined && !Array.isArray(family.child_ref_list))
      return NextResponse.json({ error: 'Choose valid child records.' }, { status: 422 });
    const children = ((family.child_ref_list as Array<{ ref?: unknown }> | undefined) ?? []).map(
      (child) => child?.ref,
    );
    if (children.some((value) => typeof value !== 'string' || !value || parents.includes(value)))
      return NextResponse.json(
        { error: 'A child must be a different person from either parent.' },
        { status: 422 },
      );
    for (const personHandle of new Set([...parents, ...children] as string[])) {
      const person = await operations.getPerson(access, personHandle);
      if (!canReadRecord(access.role, person))
        return NextResponse.json({ error: 'A selected person is unavailable.' }, { status: 403 });
    }
    const created = await operations.createFamily(access, family);
    return NextResponse.json({ family: created }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
