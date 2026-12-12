import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { grampsRequest } from '@/lib/gramps/client';
import { backupOutcome, readBackupTicket } from '@/lib/gramps/backup-jobs';

export async function GET(request: Request, { params }: { params: Promise<{ treeId: string }> }) {
  try {
    const access = await resolveTreeAccess((await params).treeId);
    assertTreeCapability(access.role, 'administer');
    const reference = new URL(request.url).searchParams.get('ticket') || '';
    let ticket;
    try {
      ticket = readBackupTicket(access, reference);
      if (!ticket.taskId) throw new Error('TASK_REQUIRED');
    } catch {
      return NextResponse.json(
        { error: 'This backup job reference has expired or is unavailable.' },
        { status: 403 },
      );
    }
    const task = await new SyncTokenGrampsBroker(async () => access.syncToken).withTreeSession(
      access,
      (token) =>
        grampsRequest<{ state?: string; status?: string; result_object?: Record<string, unknown> }>(
          `/api/tasks/${encodeURIComponent(ticket.taskId!)}`,
          token,
        ),
    );
    if (task.state === 'SUCCESS' && task.result_object && typeof task.result_object === 'object')
      return NextResponse.json(
        {
          job: backupOutcome(
            access,
            {
              action: ticket.action,
              backupId: ticket.backupId,
              uploadHash: ticket.uploadHash,
              includeSettings: ticket.includeSettings,
            },
            task.result_object,
          ),
        },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    if (
      ['FAILURE', 'REVOKED'].includes(task.state || '') ||
      ['failed', 'lost'].includes(task.status || '')
    )
      return NextResponse.json(
        {
          error:
            'Gramps could not complete this backup operation. Review the tree before retrying a restore.',
        },
        { status: 422 },
      );
    return NextResponse.json(
      { job: { state: 'processing', ticket: reference } },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'AUTH_REQUIRED')
      return NextResponse.json(
        { error: 'Sign in to check this backup operation.' },
        { status: 401 },
      );
    if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
      return NextResponse.json(
        { error: 'Backup management requires an active owner or administrator account.' },
        { status: 403 },
      );
    console.error('Backup job failed', error);
    return NextResponse.json(
      { error: 'Backup status is unavailable. Please try again.' },
      { status: 502 },
    );
  }
}
