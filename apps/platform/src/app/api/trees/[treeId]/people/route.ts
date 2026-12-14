import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { listPeopleView } from '@/lib/gramps/people-view';
import { visibleRecords } from '@/lib/gramps/privacy';
import { withBirth, type NativeEvent, type NativePerson } from '@/lib/shradh/people';

type RouteContext = { params: Promise<{ treeId: string }> };

function responseFor(error: unknown) {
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
  console.error('Genealogy operation failed', error);
  return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { treeId } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const operations = new GenealogyOperations(broker);
    const [people, events] = await Promise.all([
      operations.listPeople(access),
      operations.listEvents(access),
    ]);
    const { items, ...paging } = listPeopleView(
      withBirth(
        visibleRecords(access.role, people) as unknown as NativePerson[],
        visibleRecords(access.role, events) as unknown as NativeEvent[],
      ) as unknown as Array<Record<string, unknown>>,
      new URL(request.url).searchParams,
    );
    return NextResponse.json(
      {
        people: items,
        ...paging,
        capabilities: { edit: hasTreeCapability(access.role, 'edit') },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return responseFor(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { treeId } = await context.params;
    const person = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!person || Array.isArray(person))
      return NextResponse.json({ error: 'A person record is required.' }, { status: 422 });
    if (person.private !== undefined && typeof person.private !== 'boolean')
      return NextResponse.json(
        { error: 'Choose a valid person visibility setting.' },
        { status: 422 },
      );
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const created = await new GenealogyOperations(broker).createPerson(access, person);
    return NextResponse.json({ person: created }, { status: 201 });
  } catch (error) {
    return responseFor(error);
  }
}
