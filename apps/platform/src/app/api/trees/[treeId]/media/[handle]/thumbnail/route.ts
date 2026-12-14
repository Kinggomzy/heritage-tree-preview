import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';
import { canViewPhoto } from '@/lib/profile/photo-details';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { treeId, handle } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const size = new URL(request.url).searchParams.get('size') === 'large' ? 768 : 320;
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const media = await new GenealogyOperations(broker).getMedia(access, handle);
    if (!canReadRecord(access.role, media) || !(await canViewPhoto(access, handle)))
      return NextResponse.json({ error: 'This media item is private.' }, { status: 404 });
    const baseUrl = process.env.GRAMPS_API_URL;
    if (!baseUrl) throw new Error('GRAMPS_API_URL is not configured.');
    const image = await broker.withTreeSession(access, async (token) => {
      const response = await fetch(
        `${baseUrl}/api/media/${encodeURIComponent(handle)}/thumbnail/${size}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        },
      );
      if (!response.ok) throw new Error(`Thumbnail fetch failed: ${response.status}`);
      return {
        body: await response.arrayBuffer(),
        contentType: response.headers.get('content-type') ?? 'image/jpeg',
      };
    });
    return new NextResponse(image.body, {
      headers: { 'Content-Type': image.contentType, 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to view media.' }, { status: 401 });
    if (error instanceof Error && error.message === 'TREE_ACCESS_DENIED')
      return NextResponse.json({ error: 'You do not have access to this media.' }, { status: 403 });
    console.error('Media thumbnail failed', error);
    return NextResponse.json({ error: 'The media preview is unavailable.' }, { status: 502 });
  }
}
