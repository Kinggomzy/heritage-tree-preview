/** When a photo was taken and who may see it. Photos without details are visible to the tree. */
import { getPayload, type Where } from 'payload';
import config from '../../../payload.config';
import { hasTreeCapability } from '@/lib/auth/capabilities';
import type { TreeAccess } from '@/lib/gramps/broker';
import { treeContext } from './server';
import { canSee, type Level } from './visibility';

export type PhotoDetail = {
  id: number;
  mediaHandle: string;
  year?: number | null;
  month?: number | null;
  day?: number | null;
  audience: Level;
  ownerId: string;
};
type Access = TreeAccess & { syncToken: string };

export async function photoDetails(treeId: string, mediaHandle?: string) {
  const payload = await getPayload({ config });
  const where: Where = mediaHandle
    ? { key: { equals: `${treeId}:${mediaHandle}` } }
    : { treeId: { equals: treeId } };
  const found = await payload.find({
    collection: 'photo-details',
    where,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  return found.docs as unknown as PhotoDetail[];
}

export async function savePhotoDetail(
  treeId: string,
  mediaHandle: string,
  data: Omit<PhotoDetail, 'id' | 'mediaHandle'>,
) {
  const payload = await getPayload({ config });
  const [existing] = await photoDetails(treeId, mediaHandle);
  if (existing)
    await payload.update({
      collection: 'photo-details',
      id: existing.id,
      data,
      overrideAccess: true,
    });
  else
    await payload.create({
      collection: 'photo-details',
      data: { key: `${treeId}:${mediaHandle}`, treeId, mediaHandle, ...data },
      overrideAccess: true,
    });
}

/** The handles, among the restricted ones given, that this viewer may not see. */
async function hidden(access: Access, details: PhotoDetail[]) {
  const restricted = details.filter((item) => item.audience !== 'tree');
  if (!restricted.length) return new Set<string>();
  const tree = await treeContext(access);
  const isEditor = hasTreeCapability(access.role, 'edit');
  return new Set(
    restricted
      .filter((detail) => {
        const shown = tree.people.filter((person) =>
          (person as { media_list?: Array<{ ref?: string }> }).media_list?.some(
            (item) => item.ref === detail.mediaHandle,
          ),
        );
        return !canSee(detail.audience, {
          isSelf:
            detail.ownerId === access.userId ||
            shown.some((person) => person.handle === tree.viewerPerson),
          isClose: shown.some((person) => tree.viewerOf(person.handle).isClose),
          isEditor,
          // "Only me" stays private from editors too.
          claimed: detail.audience === 'me',
        });
      })
      .map((detail) => detail.mediaHandle),
  );
}

export const hiddenPhotos = async (access: Access) =>
  hidden(access, await photoDetails(access.productTreeId));

export const canViewPhoto = async (access: Access, mediaHandle: string) =>
  !(await hidden(access, await photoDetails(access.productTreeId, mediaHandle))).has(mediaHandle);
