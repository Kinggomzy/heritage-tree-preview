import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { visibleRecords } from '@/lib/gramps/privacy';
import { profileFailure } from '@/lib/profile/failure';
import { canViewPhoto } from '@/lib/profile/photo-details';
import { operationsFor, toggleLike } from '@/lib/profile/server';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const media = visibleRecords(access.role, await operationsFor(access).listMedia(access));
    if (!media.some((item) => item.handle === handle) || !(await canViewPhoto(access, handle)))
      return NextResponse.json({ error: 'This photo is unavailable.' }, { status: 404 });
    return NextResponse.json(await toggleLike(access.productTreeId, handle, access.userId));
  } catch (error) {
    return profileFailure(error);
  }
}
