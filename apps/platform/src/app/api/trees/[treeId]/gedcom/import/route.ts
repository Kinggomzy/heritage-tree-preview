import { foreignOriginResponse, isForeignOrigin } from '@/lib/http/origin';
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

import config from '../../../../../../../payload.config';
import { getPayload } from 'payload';

import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { auth } from '@/lib/auth/server';
import { queueImportNotification } from '@/lib/email/import-notifications';
import { createHash } from 'node:crypto';
import { readTransferTicket, transferOutcome } from '@/lib/gramps/transfer-jobs';
import { declaredGedcomVersion } from '@/lib/gramps/transfer';

type RouteContext = { params: Promise<{ treeId: string }> };

export async function POST(request: Request, context: RouteContext) {
  if (isForeignOrigin(request)) return foreignOriginResponse();
  try {
    const { treeId } = await context.params;
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'import');
    const formData = await request.formData();
    const file = formData.get('file');
    const dryRun = formData.get('dryRun') === 'true';
    if (!(file instanceof File) || file.size === 0)
      return NextResponse.json({ error: 'Choose a non-empty GEDCOM file.' }, { status: 422 });
    if (!/\.(ged|gedcom)$/i.test(file.name))
      return NextResponse.json(
        { error: 'Only .ged or .gedcom files are supported.' },
        { status: 422 },
      );
    if (file.size > 50 * 1024 * 1024)
      return NextResponse.json(
        { error: 'Choose a GEDCOM file smaller than 50 MB.' },
        { status: 413 },
      );
    const bytes = Buffer.from(await file.arrayBuffer());
    // Read bounded header metadata only; never convert or rewrite the uploaded file.
    const encoding =
      bytes[0] === 0xff && bytes[1] === 0xfe
        ? 'utf-16le'
        : bytes[0] === 0xfe && bytes[1] === 0xff
          ? 'utf-16be'
          : 'utf-8';
    const version = declaredGedcomVersion(
      new TextDecoder(encoding).decode(bytes.subarray(0, 64 * 1024)),
    );
    if (version && /^7(?:\.|$)/.test(version))
      return NextResponse.json(
        {
          error:
            'This deployment does not support GEDCOM 7. Export a GEDCOM 5.5.1 copy from the original genealogy tool, keep the original file, and review the new preview before importing.',
        },
        { status: 422, headers: { 'Cache-Control': 'private, no-store' } },
      );
    const fileHash = createHash('sha256').update(bytes).digest('hex');
    if (!dryRun) {
      try {
        const preview = readTransferTicket(access, String(formData.get('previewTicket') ?? ''));
        if (
          preview.action !== 'preview' ||
          preview.stage !== 'complete' ||
          preview.fileHash !== fileHash ||
          formData.get('confirmed') !== 'true'
        )
          throw new Error('PREVIEW_REQUIRED');
      } catch {
        return NextResponse.json(
          { error: 'Preview this exact file and confirm the import before continuing.' },
          { status: 409 },
        );
      }
    }
    const result = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).importFile(access, 'ged', file, file.type || 'application/x-gedcom', dryRun);
    const job = transferOutcome(access, dryRun ? 'preview' : 'import', result, fileHash);
    if (!dryRun) {
      try {
        const requestHeaders = await headers();
        const session = await auth.api.getSession({ headers: requestHeaders });
        const payload = await getPayload({ config });
        const preferences = await payload.find({
          collection: 'notification-preferences',
          where: { userId: { equals: access.userId } },
          limit: 1,
          overrideAccess: true,
        });
        if (session?.user.email && preferences.docs[0]?.importCompletion !== false) {
          const task = result.task as { id: string } | undefined;
          await queueImportNotification(payload, access, session.user.email, task?.id);
        }
      } catch (notificationError) {
        console.error('GEDCOM completion notification could not be queued', notificationError);
      }
    }
    return NextResponse.json(
      { job, dryRun },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to import a GEDCOM.' }, { status: 401 });
    if (
      error instanceof Error &&
      (error.message === 'TREE_ACCESS_DENIED' ||
        error.message === 'ACCOUNT_SUSPENDED' ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not permit GEDCOM import.' },
        { status: 403 },
      );
    if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
      return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
    console.error('GEDCOM import failed', error);
    return NextResponse.json({ error: 'The GEDCOM import could not be started.' }, { status: 502 });
  }
}
