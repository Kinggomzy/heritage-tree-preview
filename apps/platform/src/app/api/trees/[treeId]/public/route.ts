import config from '../../../../../../payload.config';
import { getPayload } from 'payload';
import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { hasTreeCapability, assertTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { visibleRecords } from '@/lib/gramps/privacy';
import { personName, type KinPerson } from '@/lib/kinship';
import { withBirth, type NativeEvent, type NativePerson } from '@/lib/shradh/people';
import { forgetPublicTree, isLevel, publicityFor } from '@/lib/public-trees/load';
import { defaultLevel, effectiveLevel } from '@/lib/public-trees/redact';

type RouteContext = { params: Promise<{ treeId: string }> };
const NO_STORE = { 'Cache-Control': 'private, no-store' };

function failure(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to use this tree.' }, { status: 401 });
  if (message === 'TREE_ACCESS_DENIED' || message === 'ACCOUNT_SUSPENDED')
    return NextResponse.json({ error: 'You do not have access to this tree.' }, { status: 403 });
  if (message === 'TREE_BROKER_NOT_READY')
    return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
  if (message.includes('role cannot'))
    return NextResponse.json({ error: 'Your role does not permit that change.' }, { status: 403 });
  console.error('Public listing failed', error);
  return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
}

async function loadPeople(access: Awaited<ReturnType<typeof resolveTreeAccess>>) {
  const operations = new GenealogyOperations(
    new SyncTokenGrampsBroker(async () => access.syncToken),
  );
  const [people, events] = await Promise.all([
    operations.listPeople(access),
    operations.listEvents(access),
  ]);
  return withBirth(
    visibleRecords(access.role, people) as unknown as NativePerson[],
    visibleRecords(access.role, events) as unknown as NativeEvent[],
  );
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { treeId } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const payload = await getPayload({ config });
    const tree = await payload.findByID({
      collection: 'family-trees',
      id: treeId,
      overrideAccess: true,
    });
    const canEdit = hasTreeCapability(access.role, 'edit');
    const base = {
      listed: tree.publicListing?.listed === true,
      tagline: tree.publicListing?.tagline ?? '',
      featured: tree.publicListing?.featured === true,
      featureRequested: tree.publicListing?.featureRequested === true,
      canList: access.role === 'owner',
      canEdit,
    };
    if (!canEdit) return NextResponse.json({ ...base, people: [] }, { headers: NO_STORE });
    const [people, chosen] = await Promise.all([loadPeople(access), publicityFor(treeId)]);
    return NextResponse.json(
      {
        ...base,
        people: people.map((person) => {
          const source = person as NativePerson & { private?: boolean };
          return {
            handle: person.handle,
            name: personName(person as KinPerson),
            born: person.born ? Math.floor(person.born / 10_000) : null,
            died: person.died === undefined ? null : Math.floor((person.died ?? 0) / 10_000) || 0,
            markedPrivate: source.private === true,
            chosen: chosen.get(person.handle) ?? null,
            shown: effectiveLevel(source, chosen.get(person.handle)),
            automatic: defaultLevel(source),
          };
        }),
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    return failure(error);
  }
}

/** Only the owner decides whether the tree is listed. */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { treeId } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      listed?: unknown;
      tagline?: unknown;
      requestFeature?: unknown;
    } | null;
    if (
      !body ||
      (body.listed !== undefined && typeof body.listed !== 'boolean') ||
      (body.requestFeature !== undefined && typeof body.requestFeature !== 'boolean')
    )
      return NextResponse.json({ error: 'Choose whether to list this tree.' }, { status: 422 });
    const tagline = typeof body.tagline === 'string' ? body.tagline.trim() : undefined;
    if (body.tagline !== undefined && (tagline === undefined || tagline.length > 140))
      return NextResponse.json({ error: 'Keep the tagline to 140 characters.' }, { status: 422 });
    const access = await resolveTreeAccess(treeId);
    if (access.role !== 'owner')
      return NextResponse.json({ error: 'Only the tree owner can do that.' }, { status: 403 });
    const payload = await getPayload({ config });
    const tree = await payload.findByID({
      collection: 'family-trees',
      id: treeId,
      overrideAccess: true,
    });
    const current = tree.publicListing ?? {};
    const updated = await payload.update({
      collection: 'family-trees',
      id: treeId,
      data: {
        publicListing: {
          ...current,
          ...(body.listed === undefined ? {} : { listed: body.listed }),
          ...(tagline === undefined ? {} : { tagline }),
          // Taking a tree off the list also takes it off the homepage.
          // The platform team decides featuring; the owner can only ask, and only while listed.
          ...(body.requestFeature === undefined ? {} : { featureRequested: body.requestFeature }),
        },
      },
      overrideAccess: true,
    });
    forgetPublicTree(treeId);
    return NextResponse.json(
      {
        listed: updated.publicListing?.listed === true,
        tagline: updated.publicListing?.tagline ?? '',
        featured: updated.publicListing?.featured === true,
        featureRequested: updated.publicListing?.featureRequested === true,
      },
      { headers: NO_STORE },
    );
  } catch (error) {
    return failure(error);
  }
}

/** Editors choose how each person appears; `level: null` returns to the automatic default. */
export async function PUT(request: Request, context: RouteContext) {
  try {
    const { treeId } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      handle?: unknown;
      level?: unknown;
    } | null;
    if (!body || typeof body.handle !== 'string' || !body.handle)
      return NextResponse.json({ error: 'Choose a person.' }, { status: 422 });
    if (body.level !== null && !isLevel(body.level))
      return NextResponse.json({ error: 'Choose how this person appears.' }, { status: 422 });
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    if (!(await loadPeople(access)).some((person) => person.handle === body.handle))
      return NextResponse.json({ error: 'That person is not in this tree.' }, { status: 404 });
    const payload = await getPayload({ config });
    const key = `${treeId}:${body.handle}`;
    await payload.delete({
      collection: 'person-publicity',
      where: { key: { equals: key } },
      overrideAccess: true,
    });
    if (body.level !== null)
      await payload.create({
        collection: 'person-publicity',
        data: { key, treeId, personHandle: body.handle, level: body.level as never },
        overrideAccess: true,
      });
    forgetPublicTree(treeId);
    return NextResponse.json({ handle: body.handle, level: body.level }, { headers: NO_STORE });
  } catch (error) {
    return failure(error);
  }
}
