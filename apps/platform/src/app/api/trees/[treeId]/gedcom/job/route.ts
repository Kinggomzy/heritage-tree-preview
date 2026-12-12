import { NextResponse } from 'next/server';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { grampsRequest } from '@/lib/gramps/client';
import { readTransferTicket, transferOutcome } from '@/lib/gramps/transfer-jobs';

export async function GET(request: Request, { params }: { params: Promise<{ treeId: string }> }) {
  try {
    const access = await resolveTreeAccess((await params).treeId);
    const query = new URL(request.url).searchParams;
    let ticket;
    try {
      ticket = readTransferTicket(access, query.get('ticket') || '');
    } catch {
      return NextResponse.json(
        { error: 'This transfer link has expired or is unavailable. Start the transfer again.' },
        { status: 403 },
      );
    }
    assertTreeCapability(access.role, ticket.action === 'export' ? 'export' : 'import');
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    if (ticket.stage === 'task') {
      const taskId = ticket.taskId;
      const task = await broker.withTreeSession(access, (token) =>
        grampsRequest<{ state?: string; status?: string; result_object?: Record<string, unknown> }>(
          `/api/tasks/${encodeURIComponent(taskId)}`,
          token,
        ),
      );
      if (task.state === 'SUCCESS' && task.result_object && typeof task.result_object === 'object')
        return NextResponse.json(
          { job: transferOutcome(access, ticket.action, task.result_object, ticket.fileHash) },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      if (
        ['FAILURE', 'REVOKED'].includes(task.state || '') ||
        ['failed', 'lost'].includes(task.status || '')
      )
        return NextResponse.json(
          {
            error:
              'Gramps could not complete this transfer. Check the file and your tree, then try again.',
          },
          { status: 422 },
        );
      return NextResponse.json(
        { job: { state: 'processing', ticket: query.get('ticket') } },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    if (ticket.stage !== 'download' || query.get('download') !== '1')
      return NextResponse.json(
        { error: 'Use this transfer reference from its original workflow.' },
        { status: 422 },
      );
    const filename = ticket.filename;
    return await broker.withTreeSession(access, async (token) => {
      const response = await fetch(
        `${process.env.GRAMPS_API_URL}/api/exporters/ged/file/processed/${encodeURIComponent(filename)}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' },
      );
      if (!response.ok) throw new Error('The exported file is no longer available.');
      return new Response(response.body, {
        headers: {
          'Content-Type': filename.endsWith('.gz') ? 'application/gzip' : 'application/x-gedcom',
          'Content-Disposition': `attachment; filename="family-archive.${filename.endsWith('.gz') ? 'ged.gz' : 'ged'}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to check this transfer.' }, { status: 401 });
    if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
      return NextResponse.json(
        { error: 'You do not have permission to access this transfer.' },
        { status: 403 },
      );
    console.error('GEDCOM transfer status failed', error);
    return NextResponse.json(
      { error: 'The transfer service is unavailable. Please try again.' },
      { status: 502 },
    );
  }
}
