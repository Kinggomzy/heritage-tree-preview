import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';
import { canViewPhoto } from '@/lib/profile/photo-details';
import { sanitizeFilename } from '@/lib/media/upload';

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};
const failure = (error: string, status: number) =>
  Response.json({ error }, { status, headers: privateHeaders });

export async function GET(
  request: Request,
  context: { params: Promise<{ treeId: string; handle: string }> },
) {
  try {
    const { treeId, handle } = await context.params;
    const access = await resolveTreeAccess(treeId);
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const media = await new GenealogyOperations(broker).getMedia(access, handle);
    if (!canReadRecord(access.role, media) || !(await canViewPhoto(access, handle)))
      return failure('This media item is unavailable.', 404);
    const range = request.headers.get('range');
    if (range && (range.length > 100 || !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)))
      return failure('Choose a single valid byte range.', 416);
    const base = process.env.GRAMPS_API_URL;
    if (!base) throw new Error('GRAMPS_API_URL is required.');
    const upstream = await broker.withTreeSession(access, async (token) => {
      const headers = new Headers({
        Authorization: `Bearer ${token}`,
        'Accept-Encoding': 'identity',
      });
      if (range) headers.set('Range', range);
      const ifRange = request.headers.get('if-range');
      if (range && ifRange && ifRange.length <= 1024) headers.set('If-Range', ifRange);
      const response = await fetch(
        `${base.replace(/\/$/, '')}/api/media/${encodeURIComponent(handle)}/file?download=true`,
        {
          headers,
          cache: 'no-store',
          redirect: 'error',
          signal: request.signal,
        },
      );
      if (![200, 206, 416].includes(response.status)) {
        await response.body?.cancel();
        throw new Error(`Native media file unavailable: ${response.status}`);
      }
      return response;
    });
    const filename = sanitizeFilename(
      typeof media.path === 'string' ? media.path.split(/[\\/]/).pop() || 'media' : 'media',
    );
    const encoded = encodeURIComponent(filename).replace(
      /[!'()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    const headers = new Headers({
      ...privateHeaders,
      'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${filename.replace(/[^\x20-\x7e]|["\\]/g, '_')}"; filename*=UTF-8''${encoded}`,
    });
    for (const key of [
      'content-length',
      'content-range',
      'accept-ranges',
      'etag',
      'last-modified',
    ]) {
      if (key === 'content-length' && upstream.headers.has('content-encoding')) continue;
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'AUTH_REQUIRED') return failure('Sign in to download media.', 401);
      if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message))
        return failure('You do not have access to this media.', 403);
      if (error.message === 'TREE_BROKER_NOT_READY')
        return failure('This tree is still being prepared.', 409);
      if (/Native media file unavailable: 404|Gramps request failed: 404/.test(error.message))
        return failure('This media file is unavailable.', 404);
    }
    console.error('Media download failed', error);
    return failure('The media download is unavailable. Please try again.', 502);
  }
}
