import { NextResponse } from 'next/server';

import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };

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
  if (error instanceof Error && /Gramps request failed: (403|404)/.test(error.message))
    return NextResponse.json({ error: 'This record is unavailable.' }, { status: 404 });
  console.error('Person operation failed', error);
  return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const person = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).getPerson(access, handle);
    if (!canReadRecord(access.role, person))
      return NextResponse.json({ error: 'This person is private.' }, { status: 404 });
    return NextResponse.json(
      { person, capabilities: { edit: hasTreeCapability(access.role, 'edit') } },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const person = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!person || Array.isArray(person))
      return NextResponse.json({ error: 'A person record is required.' }, { status: 422 });
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const updated = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).updatePerson(access, handle, person);
    return NextResponse.json(
      { person: updated },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'delete');
    await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).deletePerson(access, handle);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
