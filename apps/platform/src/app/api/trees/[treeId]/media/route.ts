import { foreignOriginResponse, isForeignOrigin } from '@/lib/http/origin';
import { NextResponse } from 'next/server';

import { hiddenPhotos, savePhotoDetail } from '@/lib/profile/photo-details';
import { recordUpload } from '@/lib/profile/server';
import { LEVELS, type Level } from '@/lib/profile/visibility';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { mediaUploadPolicy, assertContentMatches, validateMediaUpload } from '@/lib/media/upload';
import { visibleRecords } from '@/lib/gramps/privacy';
import { canViewPrivateRecords, hasTreeCapability } from '@/lib/auth/capabilities';

type RouteContext = { params: Promise<{ treeId: string }> };

function failure(error: unknown) {
  if (error instanceof Error && error.message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to manage media.' }, { status: 401 });
  if (
    error instanceof Error &&
    (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
      error.message.includes('role cannot'))
  )
    return NextResponse.json(
      { error: 'Your role does not permit that media action.' },
      { status: 403 },
    );
  if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
    return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
  if (error instanceof Error && /upload|file type|size/i.test(error.message))
    return NextResponse.json({ error: error.message }, { status: 422 });
  console.error('Media operation failed', error);
  return NextResponse.json({ error: 'The media service is unavailable.' }, { status: 502 });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const access = await resolveTreeAccess((await context.params).treeId);
    const [media, hidden] = await Promise.all([
      new GenealogyOperations(new SyncTokenGrampsBroker(async () => access.syncToken)).listMedia(
        access,
      ),
      hiddenPhotos(access),
    ]);
    return NextResponse.json(
      {
        media: visibleRecords(access.role, media).filter(
          (item) => !hidden.has(String(item.handle)),
        ),
        canViewHistory: canViewPrivateRecords(access.role),
        capabilities: {
          upload: hasTreeCapability(access.role, 'media'),
          delete:
            hasTreeCapability(access.role, 'media') && hasTreeCapability(access.role, 'delete'),
        },
        uploadPolicy: hasTreeCapability(access.role, 'media') ? mediaUploadPolicy() : undefined,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  if (isForeignOrigin(request)) return foreignOriginResponse();
  try {
    const form = await request.formData();
    const file = form.get('file');
    const audience = String(form.get('audience') ?? 'tree') as Level;
    if (!LEVELS.includes(audience))
      return NextResponse.json({ error: 'Choose who can see this photo.' }, { status: 422 });
    if (!(file instanceof File))
      return NextResponse.json({ error: 'Choose a file to upload.' }, { status: 422 });
    validateMediaUpload(file);
    await assertContentMatches(file);
    const access = await resolveTreeAccess((await context.params).treeId);
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const media = await operations.createMedia(access, file, file.type);
    const created = (Array.isArray(media) ? media[0] : media) as { handle?: string } | undefined;
    // A restricted photo is restricted before anyone is told it exists, or it is removed again.
    if (audience !== 'tree') {
      try {
        if (!created?.handle) throw new Error('The new photo has no handle.');
        await savePhotoDetail(access.productTreeId, created.handle, {
          year: null,
          month: null,
          day: null,
          audience,
          ownerId: access.userId,
        });
      } catch (error) {
        console.error('Photo privacy could not be saved', error);
        // The uploader may lack the delete role; this only undoes their own upload.
        if (created?.handle)
          await operations
            .deleteMedia({ ...access, role: 'owner' }, created.handle)
            .catch((reason) => console.error('Restricted upload could not be removed', reason));
        return NextResponse.json(
          { error: 'The photo could not be kept private, so it was not added. Please try again.' },
          { status: 503 },
        );
      }
    }
    // Remembers who uploaded it, for that member's profile. A failure here keeps the upload.
    if (created?.handle)
      await recordUpload(access.productTreeId, created.handle, access.userId).catch((error) =>
        console.error('Upload owner could not be recorded', error),
      );
    return NextResponse.json({ media }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (isForeignOrigin(request)) return foreignOriginResponse();
  try {
    const body = (await request.json().catch(() => null)) as { handle?: unknown } | null;
    const handle = typeof body?.handle === 'string' ? body.handle : '';
    if (!handle)
      return NextResponse.json({ error: 'Select a media item to remove.' }, { status: 422 });
    const access = await resolveTreeAccess((await context.params).treeId);
    await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).deleteMedia(access, handle);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
