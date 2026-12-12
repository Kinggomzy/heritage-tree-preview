import { NextResponse } from 'next/server';

import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };
type RelationshipRequest = {
  fatherHandle?: unknown;
  motherHandle?: unknown;
  childHandle?: unknown;
  expectedChange?: unknown;
};

function optionalHandle(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const body = (await request.json().catch(() => null)) as RelationshipRequest | null;
    if (!body)
      return NextResponse.json({ error: 'Relationship details are required.' }, { status: 422 });
    if (!Number.isInteger(body.expectedChange))
      return NextResponse.json(
        { error: 'Reload the family before editing relationships.' },
        { status: 409 },
      );
    if (
      ['fatherHandle', 'motherHandle', 'childHandle'].some(
        (key) =>
          Object.hasOwn(body, key) && typeof body[key as keyof RelationshipRequest] !== 'string',
      )
    )
      return NextResponse.json({ error: 'Choose valid person references.' }, { status: 422 });
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const family = await operations.getFamily(access, handle);
    if (!canReadRecord(access.role, family))
      return NextResponse.json({ error: 'This family is unavailable.' }, { status: 404 });
    if ((family as typeof family & { change?: number }).change !== body.expectedChange)
      return NextResponse.json(
        { error: 'This family changed. Reload the profile before saving.' },
        { status: 409 },
      );
    const childHandle = optionalHandle(body.childHandle);
    const father = Object.hasOwn(body, 'fatherHandle')
      ? (optionalHandle(body.fatherHandle) ?? '')
      : undefined;
    const mother = Object.hasOwn(body, 'motherHandle')
      ? (optionalHandle(body.motherHandle) ?? '')
      : undefined;
    if (!childHandle && father === undefined && mother === undefined)
      return NextResponse.json({ error: 'Choose a relationship to update.' }, { status: 422 });
    const parents = [father ?? family.father_handle, mother ?? family.mother_handle].filter(
      Boolean,
    );
    const children = [
      ...(family.child_ref_list ?? []).map((child) => child.ref),
      ...(childHandle ? [childHandle] : []),
    ];
    if (
      (parents.length === 2 && parents[0] === parents[1]) ||
      children.some((child) => parents.includes(child))
    )
      return NextResponse.json(
        { error: 'Parents and children must be different people.' },
        { status: 422 },
      );
    for (const personHandle of [father, mother, childHandle].filter(Boolean) as string[]) {
      const person = await operations.getPerson(access, personHandle);
      if (!canReadRecord(access.role, person))
        return NextResponse.json({ error: 'A selected person is unavailable.' }, { status: 403 });
    }
    const updated = childHandle
      ? await operations.linkChild(access, family, childHandle)
      : await operations.linkParents(access, family, father, mother);
    return NextResponse.json(
      { family: updated },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to use this tree.' }, { status: 401 });
    if (
      error instanceof Error &&
      (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not permit that change.' },
        { status: 403 },
      );
    if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
      return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
    console.error('Family relationship operation failed', error);
    return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
  }
}
