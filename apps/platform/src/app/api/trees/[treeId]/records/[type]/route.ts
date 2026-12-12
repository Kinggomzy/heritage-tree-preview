import { NextResponse } from 'next/server';

import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord, visibleRecords } from '@/lib/gramps/privacy';
import { evidenceLabel, evidenceFields } from '@/lib/gramps/evidence';

type RouteContext = { params: Promise<{ treeId: string; type: string }> };
const recordTypes = new Set(['event', 'place', 'source', 'citation']);

function typeFrom(value: string) {
  return recordTypes.has(value) ? (value as 'event' | 'place' | 'source' | 'citation') : undefined;
}

function failure(error: unknown) {
  if (error instanceof Error && error.message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to use this tree.' }, { status: 401 });
  if (error instanceof Error && ['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message))
    return NextResponse.json({ error: 'You do not have access to this tree.' }, { status: 403 });
  if (error instanceof Error && error.message.includes('role cannot'))
    return NextResponse.json({ error: 'Your role does not permit that change.' }, { status: 403 });
  console.error('Record operation failed', error);
  return NextResponse.json({ error: 'The genealogy service is unavailable.' }, { status: 502 });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { treeId, type: requestedType } = await context.params;
    const type = typeFrom(requestedType);
    if (!type) return NextResponse.json({ error: 'Unsupported record type.' }, { status: 404 });
    const access = await resolveTreeAccess(treeId);
    const records = await new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    ).listRecordsByType(access, type);
    return NextResponse.json(
      {
        records: visibleRecords(access.role, records),
        capabilities: { edit: hasTreeCapability(access.role, 'edit') },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { treeId, type: requestedType } = await context.params;
    const type = typeFrom(requestedType);
    const record = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!type) return NextResponse.json({ error: 'Unsupported record type.' }, { status: 404 });
    if (!record || Array.isArray(record))
      return NextResponse.json({ error: 'A record is required.' }, { status: 422 });
    const label = evidenceLabel(record, type);
    if (!label.trim() || label.length > 500)
      return NextResponse.json(
        { error: 'Enter a record name or reference up to 500 characters.' },
        { status: 422 },
      );
    if (record.private !== undefined && typeof record.private !== 'boolean')
      return NextResponse.json({ error: 'Choose a valid privacy setting.' }, { status: 422 });
    for (const field of evidenceFields[type]) {
      const value =
        field.key === 'lang'
          ? (record.name as { lang?: unknown } | undefined)?.lang
          : record[field.key];
      if (value !== undefined && (typeof value !== 'string' || value.length > 2000))
        return NextResponse.json(
          { error: `${field.label} must be at most 2,000 characters.` },
          { status: 422 },
        );
    }
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    if (type === 'citation') {
      if (typeof record.source_handle !== 'string' || !record.source_handle)
        return NextResponse.json(
          { error: 'Choose an existing source for this citation.' },
          { status: 422 },
        );
      const source = await operations.getSource(access, record.source_handle);
      if (!canReadRecord(access.role, source))
        return NextResponse.json({ error: 'That source is unavailable.' }, { status: 403 });
    }
    const created = await operations.createRecordByType(access, type, record);
    return NextResponse.json(
      { record: created },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}
