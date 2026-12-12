import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { canReadRecord } from '@/lib/gramps/privacy';
import { evidenceFields } from '@/lib/gramps/evidence';
import { validateGenealogyDate } from '@/lib/gramps/dates';
import { withAdvisoryLock } from '@/lib/auth/advisory-lock';
import { recordVersion } from '@/lib/gramps/record-version';
type Context = { params: Promise<{ treeId: string; type: string; handle: string }> };
type Kind = 'event' | 'place' | 'source' | 'citation';
function valid(value: string): value is Kind {
  return ['event', 'place', 'source', 'citation'].includes(value);
}
function failure(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message === 'PLACE_BUSY')
    return NextResponse.json(
      { error: 'Another place change is being saved. Please try again.' },
      { status: 409 },
    );
  if (message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to open this record.' }, { status: 401 });
  if (
    ['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(message) ||
    message.includes('role cannot')
  )
    return NextResponse.json({ error: 'Your role does not allow this action.' }, { status: 403 });
  return NextResponse.json(
    { error: 'The record service is unavailable. Try again.' },
    { status: 502 },
  );
}
export async function GET(_request: Request, { params }: Context) {
  try {
    const { treeId, type, handle } = await params;
    if (!valid(type)) return NextResponse.json({ error: 'Unknown record type.' }, { status: 404 });
    const access = await resolveTreeAccess(treeId);
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const record = await operations.getRecordByType(access, type, handle);
    if (!canReadRecord(access.role, record))
      return NextResponse.json({ error: 'This record is unavailable.' }, { status: 404 });
    return NextResponse.json(
      {
        record,
        recordVersion: recordVersion(record),
        capabilities: { edit: hasTreeCapability(access.role, 'edit') },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}
async function updateRecord(request: Request, { params }: Context) {
  try {
    const { treeId, type, handle } = await params;
    if (!valid(type)) return NextResponse.json({ error: 'Unknown record type.' }, { status: 404 });
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const body = await request.json().catch(() => null);
    if (!body || typeof body.value !== 'string' || !body.value.trim() || body.value.length > 500)
      return NextResponse.json(
        { error: 'Enter a record name or reference up to 500 characters.' },
        { status: 422 },
      );
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const record = await operations.getRecordByType(access, type, handle);
    if (!canReadRecord(access.role, record))
      return NextResponse.json({ error: 'This record is unavailable.' }, { status: 404 });
    if (!Number.isFinite(body.expectedChange) || record.change !== body.expectedChange)
      return NextResponse.json(
        { error: 'This record changed. Reload before saving.' },
        { status: 409 },
      );
    if (type === 'place' && body.expectedVersion !== recordVersion(record))
      return NextResponse.json(
        { error: 'This place changed. Reload before saving.' },
        { status: 409 },
      );
    const value = body.value.trim();
    const changes =
      type === 'source'
        ? { title: value }
        : type === 'event'
          ? { description: value }
          : type === 'citation'
            ? { page: value }
            : {
                title: value,
                name: {
                  ...(record.name && typeof record.name === 'object' ? record.name : {}),
                  value,
                },
              };
    const extras: Record<string, unknown> = {};
    if (body.fields !== undefined) {
      if (!body.fields || typeof body.fields !== 'object' || Array.isArray(body.fields))
        return NextResponse.json({ error: 'Enter valid record fields.' }, { status: 422 });
      for (const field of evidenceFields[type]) {
        const raw = body.fields[field.key];
        if (typeof raw !== 'string' || raw.length > 2000)
          return NextResponse.json(
            { error: `${field.label} must be at most 2,000 characters.` },
            { status: 422 },
          );
        if (field.key === 'lang')
          extras.name = { ...(changes as { name?: object }).name, lang: raw.trim() };
        else extras[field.key] = raw.trim();
      }
      if (typeof body.fields.private !== 'boolean')
        return NextResponse.json({ error: 'Choose a valid privacy setting.' }, { status: 422 });
      extras.private = body.fields.private;
      if (type === 'citation') {
        if (
          !Number.isInteger(body.fields.confidence) ||
          body.fields.confidence < 0 ||
          body.fields.confidence > 4 ||
          typeof body.fields.source_handle !== 'string' ||
          !body.fields.source_handle
        )
          return NextResponse.json(
            { error: 'Choose a source and confidence level.' },
            { status: 422 },
          );
        const source = await operations.getSource(access, body.fields.source_handle);
        if (!canReadRecord(access.role, source))
          return NextResponse.json(
            { error: 'The selected source is unavailable.' },
            { status: 403 },
          );
        extras.source_handle = body.fields.source_handle;
        extras.confidence = body.fields.confidence;
      }
      if (type === 'event') {
        if (typeof body.fields.place !== 'string')
          return NextResponse.json({ error: 'Choose an event place.' }, { status: 422 });
        if (body.fields.place) {
          const place = await operations.getPlace(access, body.fields.place);
          if (!canReadRecord(access.role, place))
            return NextResponse.json(
              { error: 'The selected place is unavailable.' },
              { status: 403 },
            );
        }
        extras.place = body.fields.place;
      }
    }
    if (body.date !== undefined && ['event', 'citation'].includes(type)) {
      try {
        extras.date = {
          ...(record.date && typeof record.date === 'object' ? record.date : {}),
          ...validateGenealogyDate(body.date),
        };
      } catch (error) {
        return NextResponse.json(
          { error: error instanceof Error ? error.message : 'Enter a valid date.' },
          { status: 422 },
        );
      }
    }
    const updated = await operations.updateRecordByType(access, type, handle, {
      ...record,
      ...changes,
      ...extras,
    });
    return NextResponse.json(
      { record: updated, recordVersion: recordVersion(updated) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const { treeId, type } = await context.params;
    if (type === 'place') {
      const access = await resolveTreeAccess(treeId);
      assertTreeCapability(access.role, 'edit');
    }
    return type === 'place'
      ? await withAdvisoryLock(`place-hierarchy:${treeId}`, 'PLACE_BUSY', () =>
          updateRecord(request, context),
        )
      : await updateRecord(request, context);
  } catch (error) {
    return failure(error);
  }
}
