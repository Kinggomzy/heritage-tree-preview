import { NextResponse } from 'next/server';

import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import type { GedcomExportOptions } from '@/lib/gramps/transfer';
import { canViewPrivateRecords } from '@/lib/auth/capabilities';
import { transferOutcome } from '@/lib/gramps/transfer-jobs';

type RouteContext = { params: Promise<{ treeId: string }> };
const livingModes = new Set([
  'IncludeAll',
  'FullNameOnly',
  'LastNameOnly',
  'ReplaceCompleteName',
  'ExcludeAll',
]);

export async function POST(request: Request, context: RouteContext) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const living =
      typeof body.living === 'string' && livingModes.has(body.living)
        ? (body.living as GedcomExportOptions['living'])
        : undefined;
    const options: GedcomExportOptions = {
      ...(typeof body.privateRecords === 'boolean' ? { privateRecords: body.privateRecords } : {}),
      living: living ?? 'FullNameOnly',
      ...(typeof body.includeMedia === 'boolean' ? { includeMedia: body.includeMedia } : {}),
    };
    const access = await resolveTreeAccess((await context.params).treeId);
    assertTreeCapability(access.role, 'export');
    if (options.privateRecords && !canViewPrivateRecords(access.role))
      return NextResponse.json(
        { error: 'Your role does not permit exporting private records.' },
        { status: 403 },
      );
    const result = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).createExport(access, 'ged', options);
    return NextResponse.json(
      { job: transferOutcome(access, 'export', result) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to export a GEDCOM.' }, { status: 401 });
    if (
      error instanceof Error &&
      (error.message === 'TREE_ACCESS_DENIED' ||
        error.message === 'ACCOUNT_SUSPENDED' ||
        error.message.includes('role cannot'))
    )
      return NextResponse.json(
        { error: 'Your role does not permit GEDCOM export.' },
        { status: 403 },
      );
    if (error instanceof Error && error.message === 'TREE_BROKER_NOT_READY')
      return NextResponse.json({ error: 'This tree is still being prepared.' }, { status: 409 });
    console.error('GEDCOM export failed', error);
    return NextResponse.json({ error: 'The GEDCOM export could not be started.' }, { status: 502 });
  }
}
