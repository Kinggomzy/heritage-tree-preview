import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ treeId: string; handle: string }> },
) {
  try {
    const { treeId, handle } = await params;
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const body = await request.json().catch(() => null);
    if (!Number.isInteger(body?.expectedChange))
      return NextResponse.json(
        { error: 'Reload this profile before editing the name.' },
        { status: 409 },
      );
    const first = typeof body?.firstName === 'string' ? body.firstName.trim() : '';
    const surname = typeof body?.surname === 'string' ? body.surname.trim() : '';
    if ((!first && !surname) || first.length > 200 || surname.length > 200)
      return NextResponse.json(
        { error: 'Enter a first name or surname, each up to 200 characters.' },
        { status: 422 },
      );
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const person = await operations.getPerson(access, handle);
    const current = person as typeof person & { change?: number };
    if (current.change !== body.expectedChange)
      return NextResponse.json(
        { error: 'This record changed since you opened it. Reload the profile before saving.' },
        { status: 409 },
      );
    const surnames = person.primary_name?.surname_list ?? [];
    const updated = await operations.updatePerson(access, handle, {
      ...person,
      primary_name: {
        ...person.primary_name,
        first_name: first,
        surname_list: surnames.length
          ? [{ ...surnames[0], surname }, ...surnames.slice(1)]
          : surname
            ? [{ surname }]
            : [],
      },
    });
    return NextResponse.json(
      { person: updated },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to edit this person.' }, { status: 401 });
    if (
      error instanceof Error &&
      (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not allow editing this person.' },
        { status: 403 },
      );
    console.error('Person name could not be updated.');
    return NextResponse.json({ error: 'The name could not be saved. Try again.' }, { status: 502 });
  }
}
