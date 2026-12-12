import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getPayload } from 'payload';
import config from '../../../../../../../../payload.config';

import { auth } from '@/lib/auth/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { dateLabel, type GenealogyDate } from '@/lib/gramps/dates';
import { canReadRecord, visibleRecords } from '@/lib/gramps/privacy';
import { findRelatives, genderOf, personName } from '@/lib/kinship';
import { profileFailure } from '@/lib/profile/failure';
import { likesFor, saveProfile, treeContext, uploadsBy } from '@/lib/profile/server';
import { canSee, parseProfile, sectionLevel, visibleEntries } from '@/lib/profile/visibility';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };
type Native = Record<string, unknown> & { handle: string };

const noStore = { headers: { 'Cache-Control': 'private, no-store' } };
const manages = (role: string) => role === 'owner' || role === 'administrator';
const text = (value: unknown) =>
  typeof value === 'string'
    ? value
    : String((value as { string?: string } | undefined)?.string ?? '');

async function treeMembers(treeId: string) {
  const payload = await getPayload({ config });
  const tree = await payload.findByID({
    collection: 'family-trees',
    id: treeId,
    overrideAccess: true,
  });
  const result = await auth.api.listMembers({
    headers: await headers(),
    query: { organizationId: tree.organizationId },
  });
  return result.members.map((member) => ({
    userId: member.userId,
    name: member.user.name || member.user.email,
  }));
}

async function open(context: RouteContext) {
  const { treeId, handle } = await context.params;
  const access = await resolveTreeAccess(treeId);
  const tree = await treeContext(access);
  const person = tree.people.find((item) => item.handle === handle) as unknown as Native;
  if (!person || !canReadRecord(access.role, person)) return { access, tree, person: null, handle };
  return { access, tree, person, handle };
}

const missing = () => NextResponse.json({ error: 'This record is unavailable.' }, { status: 404 });

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { access, tree, person, handle } = await open(context);
    if (!person) return missing();
    const row = tree.rows.find((item) => item.personHandle === handle);
    const viewer = tree.viewerOf(handle);
    const privacy = row?.privacy ?? {};
    const show = (section: Parameters<typeof sectionLevel>[1]) =>
      canSee(sectionLevel(privacy, section), viewer);
    const canEdit = viewer.claimed ? viewer.isSelf : viewer.isEditor;

    const [events, places, media] = await Promise.all([
      tree.operations.listEvents(access),
      tree.operations.listPlaces(access),
      tree.operations.listMedia(access),
    ]);
    const visibleEvents = visibleRecords(access.role, events) as Native[];
    const placeNames = new Map(
      (visibleRecords(access.role, places) as Native[]).map((place) => [
        place.handle,
        text((place.name as { value?: string } | undefined)?.value ?? place.title),
      ]),
    );
    const refs = ((person.event_ref_list ?? []) as Array<{ ref?: string }>).map((item) => item.ref);
    const timeline = refs.flatMap((ref) => {
      const event = visibleEvents.find((item) => item.handle === ref);
      if (!event) return [];
      const date = event.date as (GenealogyDate & { sortval?: number; year?: number }) | undefined;
      return [
        {
          handle: event.handle,
          type: text(event.type) || 'Event',
          date: date ? dateLabel(date) : '',
          sort: date?.sortval ?? 0,
          place: placeNames.get(String(event.place ?? '')) ?? '',
          description: text(event.description),
        },
      ];
    });

    const attached = new Set(
      ((person.media_list ?? []) as Array<{ ref?: string }>).map((item) => item.ref),
    );
    const uploaded = new Set(row?.userId ? await uploadsBy(access.productTreeId, row.userId) : []);
    const pictures = (visibleRecords(access.role, media) as Native[]).filter(
      (item) =>
        String(item.mime ?? '').startsWith('image/') &&
        (attached.has(item.handle) || uploaded.has(item.handle)),
    );
    const likes = await likesFor(
      access.productTreeId,
      pictures.map((item) => item.handle),
      access.userId,
    );

    return NextResponse.json(
      {
        person: {
          handle,
          name: personName(person as never),
          gender: genderOf(person as never),
          private: person.private === true,
        },
        entries: visibleEntries(row?.entries ?? [], privacy, viewer),
        events: show('events') ? timeline.sort((a, b) => a.sort - b.sort) : null,
        relatives: show('family')
          ? findRelatives(tree.graph, handle).filter((item) => item.distance <= 2)
          : null,
        photos: show('photos')
          ? pictures.map((item) => ({
              handle: item.handle,
              title: text(item.desc),
              ofPerson: attached.has(item.handle),
              byPerson: uploaded.has(item.handle),
              ...likes(item.handle),
            }))
          : null,
        privacy: canEdit ? privacy : undefined,
        viewer: {
          isSelf: viewer.isSelf,
          claimed: viewer.claimed,
          canEdit,
          canAddPhoto:
            access.role === 'owner' ||
            access.role === 'administrator' ||
            access.role === 'editor' ||
            access.role === 'contributor',
          canLink: manages(access.role),
        },
        link: manages(access.role)
          ? { userId: row?.userId ?? null, members: await treeMembers(access.productTreeId) }
          : undefined,
      },
      noStore,
    );
  } catch (error) {
    return profileFailure(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { access, tree, person, handle } = await open(context);
    if (!person) return missing();
    const viewer = tree.viewerOf(handle);
    // A linked profile belongs to that member; otherwise editors maintain it.
    if (viewer.claimed ? !viewer.isSelf : !viewer.isEditor)
      return NextResponse.json({ error: 'You cannot edit this profile.' }, { status: 403 });
    const profile = parseProfile(await request.json().catch(() => null));
    if (!profile)
      return NextResponse.json({ error: 'Check the profile details.' }, { status: 422 });
    await saveProfile(access.productTreeId, handle, profile);
    return NextResponse.json({ saved: true });
  } catch (error) {
    return profileFailure(error);
  }
}

/** Links a tree member to this person, or removes the link. Owners and administrators only. */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { access, tree, person, handle } = await open(context);
    if (!person) return missing();
    const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
    const userId = body?.userId === null ? null : String(body?.userId ?? '');
    const viewer = tree.viewerOf(handle);
    if (!manages(access.role) && !(viewer.isSelf && userId === null))
      return NextResponse.json(
        { error: 'Only an administrator can link members.' },
        { status: 403 },
      );
    const row = tree.rows.find((item) => item.personHandle === handle);
    if (userId !== null) {
      if (row?.userId && row.userId !== userId)
        return NextResponse.json(
          { error: 'Unlink the current member before linking another.' },
          { status: 409 },
        );
      if (!(await treeMembers(access.productTreeId)).some((member) => member.userId === userId))
        return NextResponse.json({ error: 'Choose a member of this tree.' }, { status: 422 });
      for (const other of tree.rows)
        if (other.userId === userId && other.personHandle !== handle)
          await saveProfile(access.productTreeId, other.personHandle, release(other));
      await saveProfile(access.productTreeId, handle, { userId });
    } else if (row?.userId) {
      await saveProfile(access.productTreeId, handle, release(row));
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    return profileFailure(error);
  }
}

/** Unlinking must not reveal what the member had restricted, so only shared entries remain. */
function release(row: {
  entries?: Parameters<typeof visibleEntries>[0] | null;
  privacy?: object | null;
}) {
  const stranger = { isSelf: false, isClose: false, isEditor: false, claimed: true };
  return {
    userId: null,
    entries: visibleEntries(row.entries ?? [], row.privacy ?? {}, stranger),
    privacy: {},
  };
}
