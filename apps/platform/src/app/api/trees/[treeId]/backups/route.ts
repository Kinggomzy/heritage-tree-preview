import { NextResponse } from 'next/server';

import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { backupOutcome, readBackupTicket, storedBackup } from '@/lib/gramps/backup-jobs';

type RouteContext = { params: Promise<{ treeId: string }> };

function failure(error: unknown) {
  if (error instanceof Error && error.message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to manage backups.' }, { status: 401 });
  if (
    error instanceof Error &&
    (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
      error.message.includes('role cannot'))
  )
    return NextResponse.json(
      { error: 'Your role does not permit backup management.' },
      { status: 403 },
    );
  if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
    return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
  if (error instanceof Error && /Gramps request failed: 429/.test(error.message))
    return NextResponse.json(
      { error: 'Too many backup requests. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  console.error('Backup operation failed', error);
  return NextResponse.json({ error: 'The backup service is unavailable.' }, { status: 502 });
}

async function operationsFor(treeId: string) {
  const access = await resolveTreeAccess(treeId);
  assertTreeCapability(access.role, 'administer');
  return {
    access,
    operations: new GenealogyOperations(new SyncTokenGrampsBroker(async () => access.syncToken)),
  };
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { access, operations } = await operationsFor((await context.params).treeId);
    return NextResponse.json(
      { backups: (await operations.listBackups(access)).map(storedBackup) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { access, operations } = await operationsFor((await context.params).treeId);
    return NextResponse.json(
      { job: backupOutcome(access, { action: 'create' }, await operations.createBackup(access)) },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const backupId = typeof body?.backupId === 'string' ? body.backupId : '';
    if (!backupId || backupId.length > 200)
      return NextResponse.json({ error: 'Select a backup to restore.' }, { status: 422 });
    const { access, operations } = await operationsFor((await context.params).treeId);
    const dryRun = body?.dryRun === true;
    const includeSettings = body?.includeTreeSettings === true;
    if (body?.includeUsers === true)
      return NextResponse.json(
        { error: 'Product accounts and memberships cannot be restored from a Gramps archive.' },
        { status: 422 },
      );
    if (!dryRun) {
      try {
        const preview = readBackupTicket(
          access,
          typeof body?.previewTicket === 'string' ? body.previewTicket : '',
        );
        if (
          preview.action !== 'preview' ||
          !preview.complete ||
          preview.taskId ||
          preview.backupId !== backupId ||
          preview.includeSettings !== includeSettings ||
          body?.confirmed !== true
        )
          throw new Error('PREVIEW_REQUIRED');
      } catch {
        return NextResponse.json(
          {
            error:
              'Complete and review the preview for this archive and these options, then explicitly confirm the restore.',
          },
          { status: 409 },
        );
      }
    }
    const available = await operations.listBackups(access);
    if (!available.some((backup) => backup.id === backupId && backup.restorable === true))
      return NextResponse.json(
        { error: 'This archive is no longer available or cannot be restored by this server.' },
        { status: 409 },
      );
    const result = await operations.restoreBackup(access, backupId, {
      dryRun,
      includeData: true,
      includeTreeSettings: includeSettings,
      includeUsers: false,
    });
    return NextResponse.json(
      {
        job: backupOutcome(
          access,
          { action: dryRun ? 'preview' : 'restore', backupId, includeSettings },
          result,
        ),
        dryRun,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}
