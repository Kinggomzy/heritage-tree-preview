import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { shradhInfo, todayInIndia } from '@/lib/hindu/shradh';
import { findRelatives, genderOf, personName } from '@/lib/kinship';
import type { ListRow } from '@/lib/list-view';
import { profileFailure } from '@/lib/profile/failure';
import { treeContext } from '@/lib/profile/server';
import { canSee, sectionLevel, visibleEntries } from '@/lib/profile/visibility';
import { remembered, type NativePerson } from '@/lib/shradh/people';
import { choiceOf, shradhSettings } from '@/lib/shradh/server';

type RouteContext = { params: Promise<{ treeId: string }> };

/** Everyone in the tree with the important details, related to one chosen person. */
export async function GET(request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const tree = await treeContext(access);
    const settings = await shradhSettings(access.productTreeId);
    const wanted = new URL(request.url).searchParams.get('person');
    const focus =
      tree.people.find((person) => person.handle === wanted)?.handle ??
      tree.viewerPerson ??
      tree.people[0]?.handle;
    const relations = new Map(
      (focus ? findRelatives(tree.graph, focus) : []).map((item) => [item.handle, item]),
    );
    const today = todayInIndia();
    const rows: ListRow[] = tree.people.map((person) => {
      const profile = tree.rows.find((item) => item.personHandle === person.handle);
      const viewer = tree.viewerOf(person.handle);
      const privacy = profile?.privacy ?? {};
      const entries = visibleEntries(profile?.entries ?? [], privacy, viewer);
      const value = (key: string) => entries.find((entry) => entry.key === key)?.value ?? '';
      const dated = canSee(sectionLevel(privacy, 'events'), viewer);
      const setting = settings.find((item) => item.personHandle === person.handle);
      const death = dated
        ? remembered(
            person as unknown as NativePerson,
            tree.events,
            profile?.entries ?? [],
            Boolean(choiceOf(setting)),
          )
        : null;
      const relative = relations.get(person.handle);
      return {
        handle: person.handle,
        name: personName(person),
        gender: genderOf(person),
        relation: person.handle === focus ? 'Starting person' : (relative?.title ?? ''),
        steps: relative?.steps,
        born: dated ? (person.born ?? 0) : 0,
        died: dated ? (person.died ?? null) : null,
        tithi: death ? shradhInfo(death, today, choiceOf(setting)).label : '',
        gotra: value('gotra'),
        hometown: value('hometown'),
        city: value('currentCity'),
        occupation: value('occupation'),
      };
    });
    return NextResponse.json(
      { focus, rows },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return profileFailure(error);
  }
}
