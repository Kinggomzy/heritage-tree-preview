import { NextResponse } from 'next/server';

import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';

type RouteContext = { params: Promise<{ treeId: string; backupId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { treeId, backupId } = await context.params;
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(backupId))
      return NextResponse.json({ error: 'Invalid backup identifier.' }, { status: 422 });
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'administer');
    const baseUrl = process.env.GRAMPS_API_URL;
    if (!baseUrl) throw new Error('GRAMPS_API_URL is not configured.');
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    return await broker.withTreeSession(access, async (token) => {
      const range = request.headers.get('range');
      const response = await fetch(`${baseUrl}/api/backups/${encodeURIComponent(backupId)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(range && range.length < 2048 ? { Range: range } : {}),
        },
        cache: 'no-store',
      });
      if (response.status === 404)
        return NextResponse.json({ error: 'This backup is no longer stored.' }, { status: 404 });
      if (!response.ok && response.status !== 416)
        throw new Error(`Backup download failed: ${response.status}`);
      const headers = new Headers({
        'Content-Type': response.headers.get('content-type') ?? 'application/x-tar',
        'Content-Disposition':
          response.headers.get('content-disposition') ??
          `attachment; filename="tree-backup-${backupId}.tar"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      for (const name of [
        'content-length',
        'content-range',
        'accept-ranges',
        'etag',
        'last-modified',
      ]) {
        const value = response.headers.get(name);
        if (value) headers.set(name, value);
      }
      return new Response(response.body, { status: response.status, headers });
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to download backups.' }, { status: 401 });
    if (
      error instanceof Error &&
      (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not permit backup downloads.' },
        { status: 403 },
      );
    console.error('Backup download failed', error);
    return NextResponse.json({ error: 'The backup download is unavailable.' }, { status: 502 });
  }
}
