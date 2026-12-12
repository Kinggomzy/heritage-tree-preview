import { NextResponse } from 'next/server';

import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const body = (await request.json().catch(() => null)) as { mediaHandle?: unknown } | null;
    const mediaHandle = typeof body?.mediaHandle === 'string' ? body.mediaHandle : '';
    if (!mediaHandle)
      return NextResponse.json(
        { error: 'Choose a media item for the profile photo.' },
        { status: 422 },
      );
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const person = await operations.getPerson(access, handle);
    const photo = await operations.getMedia(access, mediaHandle);
    if (!canReadRecord(access.role, person) || !canReadRecord(access.role, photo))
      return NextResponse.json(
        { error: 'The selected person or media is unavailable.' },
        { status: 403 },
      );
    if (typeof photo.mime !== 'string' || !photo.mime.startsWith('image/'))
      return NextResponse.json(
        { error: 'Choose an image for the profile photo.' },
        { status: 422 },
      );
    const record = person as typeof person & { media_list?: unknown[] };
    const media = Array.isArray(record.media_list) ? record.media_list : [];
    const remaining = media.filter(
      (item: unknown) =>
        !(item && typeof item === 'object' && (item as { ref?: unknown }).ref === mediaHandle),
    );
    const selected = media.find(
      (item: unknown) =>
        item && typeof item === 'object' && (item as { ref?: unknown }).ref === mediaHandle,
    ) ?? { ref: mediaHandle };
    const updated = await operations.updatePerson(access, handle, {
      ...record,
      media_list: [selected, ...remaining],
    });
    return NextResponse.json({ person: updated });
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to update a profile photo.' }, { status: 401 });
    if (
      error instanceof Error &&
      (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not permit this change.' },
        { status: 403 },
      );
    console.error('Profile photo update failed', error);
    return NextResponse.json({ error: 'The profile photo could not be updated.' }, { status: 502 });
  }
}
