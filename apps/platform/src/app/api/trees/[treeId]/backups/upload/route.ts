import { foreignOriginResponse, isForeignOrigin } from '@/lib/http/origin';
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { grampsRequest } from '@/lib/gramps/client';
import { backupOutcome, readBackupTicket } from '@/lib/gramps/backup-jobs';

export async function POST(request: Request, { params }: { params: Promise<{ treeId: string }> }) {
  if (isForeignOrigin(request)) return foreignOriginResponse();
  try {
    const access = await resolveTreeAccess((await params).treeId);
    assertTreeCapability(access.role, 'administer');
    if (Number(request.headers.get('content-length')) > 101 * 1024 * 1024)
      return NextResponse.json({ error: 'Choose an archive up to 100 MB.' }, { status: 413 });
    const form = await request.formData();
    const file = form.get('file');
    if (
      !(file instanceof File) ||
      !file.size ||
      file.size > 100 * 1024 * 1024 ||
      !/\.tar$/i.test(file.name)
    )
      return NextResponse.json(
        { error: 'Choose a non-empty Gramps backup .tar archive up to 100 MB.' },
        { status: 422 },
      );
    const dryRun = form.get('dryRun') === 'true';
    const includeSettings = form.get('includeTreeSettings') === 'true';
    const digest = createHash('sha256');
    const reader = file.stream().getReader();
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        digest.update(chunk.value);
      }
    } finally {
      reader.releaseLock();
    }
    const uploadHash = digest.digest('hex');
    if (!dryRun) {
      try {
        const preview = readBackupTicket(access, String(form.get('previewTicket') || ''));
        if (
          preview.action !== 'preview' ||
          !preview.complete ||
          preview.taskId ||
          preview.backupId ||
          preview.uploadHash !== uploadHash ||
          preview.includeSettings !== includeSettings ||
          form.get('confirmed') !== 'true'
        )
          throw new Error('PREVIEW_REQUIRED');
      } catch {
        return NextResponse.json(
          {
            error:
              'Preview this exact archive with the selected settings, review the changes, and confirm the restore.',
          },
          { status: 409 },
        );
      }
    }
    const query = new URLSearchParams({
      dry_run: String(dryRun),
      data: 'true',
      tree_settings: String(includeSettings),
      users: 'false',
    });
    const result = await new SyncTokenGrampsBroker(async () => access.syncToken).withTreeSession(
      access,
      (token) =>
        grampsRequest<Record<string, unknown>>(`/api/backups/restore?${query}`, token, {
          method: 'POST',
          body: file,
          headers: { 'Content-Type': 'application/x-tar' },
        }),
    );
    return NextResponse.json(
      {
        job: backupOutcome(
          access,
          { action: dryRun ? 'preview' : 'restore', uploadHash, includeSettings },
          result,
        ),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to restore an archive.' }, { status: 401 });
    if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
      return NextResponse.json(
        { error: 'Archive restore requires an active tree owner or administrator account.' },
        { status: 403 },
      );
    if (code === 'Gramps request failed: 422' || code === 'Gramps request failed: 400')
      return NextResponse.json(
        {
          error:
            'Gramps could not validate this archive. Choose an original supported Gramps Web backup .tar file.',
        },
        { status: 422 },
      );
    console.error('Uploaded backup operation failed', error);
    return NextResponse.json(
      { error: 'The archive could not be processed. Review the tree before retrying a restore.' },
      { status: 502 },
    );
  }
}
