import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { personName } from '@/lib/kinship';
import { profileFailure } from '@/lib/profile/failure';
import { treeContext } from '@/lib/profile/server';
import { visibleEntries } from '@/lib/profile/visibility';

type RouteContext = { params: Promise<{ treeId: string }> };

/** People with the profile details this viewer is allowed to filter by. */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const tree = await treeContext(access);
    const people = tree.rows.flatMap((row) => {
      const person = tree.people.find((item) => item.handle === row.personHandle);
      if (!person) return [];
      const entries = visibleEntries(
        row.entries ?? [],
        row.privacy ?? {},
        tree.viewerOf(row.personHandle),
      );
      return entries.length
        ? [{ handle: row.personHandle, name: personName(person), entries }]
        : [];
    });
    return NextResponse.json({ people }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return profileFailure(error);
  }
}
