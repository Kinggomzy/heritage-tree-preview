import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { visibleRecords } from '@/lib/gramps/privacy';
import { profileFailure } from '@/lib/profile/failure';
import { hiddenPhotos } from '@/lib/profile/photo-details';
import { treeContext } from '@/lib/profile/server';
import { canSee, sectionLevel } from '@/lib/profile/visibility';

/** The picture each person is shown with in the family tree, as far as the viewer may see it. */
export async function GET(_request: Request, context: { params: Promise<{ treeId: string }> }) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const tree = await treeContext(access);
    const hidden = await hiddenPhotos(access);
    const images = new Set(
      visibleRecords(access.role, await tree.operations.listMedia(access))
        .filter(
          (item) =>
            String(item.mime ?? '').startsWith('image/') && !hidden.has(String(item.handle)),
        )
        .map((item) => String(item.handle)),
    );
    const privacy = new Map(tree.rows.map((row) => [row.personHandle, row.privacy]));
    const portraits: Record<string, string> = {};
    for (const person of tree.people) {
      const attached = (person as { media_list?: Array<{ ref?: string }> }).media_list ?? [];
      // The first attached picture is the one chosen as the profile photo.
      const photo = attached.find((item) => images.has(item.ref ?? ''))?.ref;
      const level = sectionLevel(privacy.get(person.handle) ?? {}, 'photos');
      if (photo && canSee(level, tree.viewerOf(person.handle))) portraits[person.handle] = photo;
    }
    return NextResponse.json({ portraits }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return profileFailure(error);
  }
}
