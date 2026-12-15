/** Storage and viewer rules shared by the profile, like and directory routes. */
import { getPayload, type Where } from 'payload';
import config from '../../../payload.config';
import type { TreeAccess } from '@/lib/gramps/broker';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { visibleRecords } from '@/lib/gramps/privacy';
import { hasTreeCapability } from '@/lib/auth/capabilities';
import { withBirth, withMarriage, type NativeEvent } from '@/lib/shradh/people';
import { buildGraph, findRelatives, type KinFamily, type KinPerson } from '@/lib/kinship';
import type { Entry, Privacy, Viewer } from './visibility';

export type ProfileRow = {
  id: number | string;
  personHandle: string;
  userId?: string | null;
  entries?: Entry[] | null;
  privacy?: Privacy | null;
};

const CLOSE = 2; // parents, children, siblings, partners, grandparents, grandchildren

export function operationsFor(access: TreeAccess & { syncToken: string }) {
  return new GenealogyOperations(new SyncTokenGrampsBroker(async () => access.syncToken));
}

async function find<T>(
  collection: 'person-profiles' | 'photo-likes' | 'media-uploads',
  where: Where,
) {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection,
    where,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  return result.docs as unknown as T[];
}

export const profileRows = (treeId: string) =>
  find<ProfileRow>('person-profiles', { treeId: { equals: treeId } });

export async function saveProfile(
  treeId: string,
  personHandle: string,
  data: { userId?: string | null; entries?: Entry[]; privacy?: Privacy },
) {
  const payload = await getPayload({ config });
  const key = `${treeId}:${personHandle}`;
  const [existing] = await find<ProfileRow>('person-profiles', { key: { equals: key } });
  if (existing)
    await payload.update({
      collection: 'person-profiles',
      id: existing.id,
      data,
      overrideAccess: true,
    });
  else
    await payload.create({
      collection: 'person-profiles',
      data: { key, treeId, personHandle, ...data },
      overrideAccess: true,
    });
}

/** The visible people and families, plus who the viewer is in this tree. */
export async function treeContext(access: TreeAccess & { syncToken: string }) {
  const operations = operationsFor(access);
  const [allPeople, allFamilies, allEvents, rows] = await Promise.all([
    operations.listPeople(access),
    operations.listFamilies(access),
    operations.listEvents(access),
    profileRows(access.productTreeId),
  ]);
  const visibleEvents = visibleRecords(access.role, allEvents) as unknown as NativeEvent[];
  const events = new Map(visibleEvents.map((event) => [event.handle, event]));
  const people = withBirth(
    visibleRecords(access.role, allPeople) as unknown as KinPerson[],
    visibleEvents,
  );
  const families = withMarriage(
    visibleRecords(access.role, allFamilies) as Array<{ event_ref_list?: Array<{ ref?: string }> }>,
    visibleEvents,
  ) as unknown as KinFamily[];
  const graph = buildGraph(people, families);
  const viewerPerson = rows.find((row) => row.userId === access.userId)?.personHandle;
  const closeToViewer = new Set(
    viewerPerson
      ? findRelatives(graph, viewerPerson)
          .filter((relative) => relative.distance <= CLOSE)
          .map((relative) => relative.handle)
      : [],
  );
  const viewerOf = (handle: string): Viewer => {
    const owner = rows.find((row) => row.personHandle === handle)?.userId;
    return {
      isSelf: owner === access.userId,
      isClose: closeToViewer.has(handle),
      isEditor: hasTreeCapability(access.role, 'edit'),
      claimed: Boolean(owner),
    };
  };
  return { operations, events, people, families, graph, rows, viewerPerson, viewerOf };
}

export async function likesFor(treeId: string, handles: string[], userId: string) {
  const likes = handles.length
    ? await find<{ mediaHandle: string; userId: string }>('photo-likes', {
        and: [{ treeId: { equals: treeId } }, { mediaHandle: { in: handles } }],
      })
    : [];
  return (handle: string) => {
    const mine = likes.filter((like) => like.mediaHandle === handle);
    return { likes: mine.length, liked: mine.some((like) => like.userId === userId) };
  };
}

export async function toggleLike(treeId: string, mediaHandle: string, userId: string) {
  const payload = await getPayload({ config });
  const key = `${treeId}:${mediaHandle}:${userId}`;
  const [existing] = await find<{ id: number }>('photo-likes', { key: { equals: key } });
  if (existing)
    await payload.delete({ collection: 'photo-likes', id: existing.id, overrideAccess: true });
  else
    await payload.create({
      collection: 'photo-likes',
      data: { key, treeId, mediaHandle, userId },
      overrideAccess: true,
    });
  return (await likesFor(treeId, [mediaHandle], userId))(mediaHandle);
}

export async function recordUpload(treeId: string, mediaHandle: string, userId: string) {
  const payload = await getPayload({ config });
  await payload.create({
    collection: 'media-uploads',
    data: { key: `${treeId}:${mediaHandle}`, treeId, mediaHandle, userId },
    overrideAccess: true,
  });
}

export async function uploadsBy(treeId: string, userId: string): Promise<string[]> {
  const rows = await find<{ mediaHandle: string }>('media-uploads', {
    and: [{ treeId: { equals: treeId } }, { userId: { equals: userId } }],
  });
  return rows.map((row) => row.mediaHandle);
}

export async function deleteTreeProfileData(treeId: string) {
  const payload = await getPayload({ config });
  for (const collection of [
    'person-profiles',
    'photo-likes',
    'media-uploads',
    'shradh-records',
    'shradh-settings',
    'reminder-log',
    'photo-details',
    'person-publicity',
  ] as const)
    await payload.delete({
      collection,
      where: { treeId: { equals: treeId } },
      overrideAccess: true,
    });
  await payload.delete({
    collection: 'merge-requests',
    where: { or: [{ sourceTreeId: { equals: treeId } }, { targetTreeId: { equals: treeId } }] },
    overrideAccess: true,
  });
}
