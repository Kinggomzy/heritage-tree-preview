import { resolveTreeAccess } from '@/lib/auth/tree-access';
import {
  assertTreeCapability,
  canViewPrivateRecords,
  hasTreeCapability,
} from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import type { GrampsRecord } from '@/lib/gramps/client';
import { canReadRecord, visibleRecords } from '@/lib/gramps/privacy';
import { dateLabel, type GenealogyDate } from '@/lib/gramps/dates';

type Context = { params: Promise<{ treeId: string; kind: string; handle: string }> };
type Kind = 'person' | 'family' | 'event';
type EventReference = Record<string, unknown> & { ref: string; role?: string; private?: boolean };
async function contextFor(params: Context['params']) {
  const { treeId, kind, handle } = await params;
  if (!['person', 'family', 'event'].includes(kind)) throw new Error('UNKNOWN_RECORD');
  const access = await resolveTreeAccess(treeId);
  const operations = new GenealogyOperations(
    new SyncTokenGrampsBroker(async () => access.syncToken),
  );
  const record = (kind === 'person'
    ? await operations.getPerson(access, handle)
    : kind === 'family'
      ? await operations.getFamily(access, handle)
      : await operations.getEvent(access, handle)) as unknown as GrampsRecord;
  if (!canReadRecord(access.role, record)) throw new Error('UNKNOWN_RECORD');
  return { access, operations, record, kind: kind as Kind, handle };
}
function eventReferences(record: GrampsRecord) {
  const references = record.event_ref_list;
  if (references === undefined) return [];
  if (
    !Array.isArray(references) ||
    references.some((value) => !value || typeof value !== 'object' || typeof value.ref !== 'string')
  )
    throw new Error('INVALID_REFERENCE_DATA');
  return references as EventReference[];
}
function citations(record: GrampsRecord) {
  const references = record.citation_list;
  if (references === undefined) return [];
  if (!Array.isArray(references) || references.some((value) => typeof value !== 'string'))
    throw new Error('INVALID_REFERENCE_DATA');
  return references as string[];
}
function failure(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code === 'AUTH_REQUIRED')
    return Response.json({ error: 'Sign in to open linked evidence.' }, { status: 401 });
  if (code === 'UNKNOWN_RECORD')
    return Response.json({ error: 'This record is unavailable.' }, { status: 404 });
  if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
    return Response.json({ error: 'Your account cannot change this record.' }, { status: 403 });
  if (code.includes('409'))
    return Response.json(
      { error: 'This record changed. Reload its links before saving.' },
      { status: 409 },
    );
  return Response.json(
    { error: 'Linked evidence is unavailable. Check this record before trying again.' },
    { status: 502 },
  );
}
export async function GET(_request: Request, { params }: Context) {
  try {
    const { access, operations, record, kind } = await contextFor(params);
    const canEdit = hasTreeCapability(access.role, 'edit');
    const eventRefs = kind === 'event' ? [] : eventReferences(record);
    const citationRefs = citations(record);
    const [events, evidence, sources] = await Promise.all([
      kind === 'event' ? Promise.resolve([]) : operations.listEvents(access),
      operations.listCitations(access),
      operations.listSources(access),
    ]);
    const eventOptions = visibleRecords(access.role, events)
      .filter((event) => canEdit || eventRefs.some((reference) => reference.ref === event.handle))
      .map((event) => ({
        handle: event.handle,
        label:
          [
            typeof event.description === 'string' ? event.description : '',
            typeof event.type === 'string' ? event.type : '',
            dateLabel(event.date as GenealogyDate | undefined),
          ]
            .filter((value) => value && value !== 'Not recorded')
            .join(' · ') ||
          event.gramps_id ||
          'Untitled event',
      }));
    const sourceLabels = new Map(
      visibleRecords(access.role, sources).map((source) => [
        source.handle,
        typeof source.title === 'string' ? source.title : 'Source',
      ]),
    );
    const citationOptions = visibleRecords(access.role, evidence)
      .filter((citation) => canEdit || citationRefs.includes(citation.handle))
      .map((citation) => ({
        handle: citation.handle,
        label: [
          sourceLabels.get(String(citation.source_handle || '')),
          typeof citation.page === 'string' && citation.page
            ? citation.page
            : String(citation.gramps_id || 'Citation'),
        ]
          .filter(Boolean)
          .join(' · '),
      }));
    return Response.json(
      {
        change: record.change,
        canEdit,
        events: eventOptions,
        citations: citationOptions,
        eventLinks: eventRefs.flatMap((reference, index) => {
          const event = eventOptions.find((value) => value.handle === reference.ref);
          return event && (!reference.private || canViewPrivateRecords(access.role))
            ? [
                {
                  index,
                  reference: reference.ref,
                  label: event.label,
                  role: typeof reference.role === 'string' ? reference.role : 'Primary',
                  private: Boolean(reference.private),
                },
              ]
            : [];
        }),
        citationLinks: citationRefs.flatMap((reference) => {
          const citation = citationOptions.find((value) => value.handle === reference);
          return citation ? [{ reference, label: citation.label }] : [];
        }),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request, { params }: Context) {
  try {
    const { access, operations, record, kind, handle } = await contextFor(params);
    assertTreeCapability(access.role, 'edit');
    const body = await request.json().catch(() => null);
    if (!body || !Number.isInteger(body.expectedChange) || record.change !== body.expectedChange)
      return Response.json(
        { error: 'This record changed. Reload its links before saving.' },
        { status: 409 },
      );
    const reference = typeof body.reference === 'string' ? body.reference : '';
    if (!reference || reference.length > 100)
      return Response.json({ error: 'Choose a record to link.' }, { status: 422 });
    const action = body.action;
    let changes: Record<string, unknown>;
    if (['attach-event', 'update-event', 'detach-event'].includes(action) && kind !== 'event') {
      const event = await operations.getEvent(access, reference);
      if (!canReadRecord(access.role, event))
        return Response.json({ error: 'This event is unavailable.' }, { status: 404 });
      const refs = eventReferences(record);
      if (
        action !== 'attach-event' &&
        (!Number.isInteger(body.index) || !refs[body.index] || refs[body.index].ref !== reference)
      )
        return Response.json(
          { error: 'This event link changed. Reload its links.' },
          { status: 409 },
        );
      if (action === 'detach-event')
        changes = { event_ref_list: refs.filter((_value, index) => index !== body.index) };
      else {
        if (
          typeof body.role !== 'string' ||
          !body.role.trim() ||
          body.role.length > 100 ||
          typeof body.private !== 'boolean'
        )
          return Response.json(
            { error: 'Enter a role of up to 100 characters and choose link privacy.' },
            { status: 422 },
          );
        if (action === 'attach-event' && refs.some((value) => value.ref === reference))
          return Response.json(
            { error: 'This event is already linked. Edit its role below.' },
            { status: 409 },
          );
        const link = {
          ...(action === 'update-event' ? refs[body.index] : {}),
          ref: reference,
          role: body.role.trim(),
          private: body.private,
        };
        changes = {
          event_ref_list:
            action === 'attach-event'
              ? [...refs, link]
              : refs.map((value, index) => (index === body.index ? link : value)),
        };
      }
    } else if (action === 'attach-citation' || action === 'detach-citation') {
      const citation = await operations.getCitation(access, reference);
      if (!canReadRecord(access.role, citation))
        return Response.json({ error: 'This citation is unavailable.' }, { status: 404 });
      const refs = citations(record);
      changes = {
        citation_list:
          action === 'attach-citation'
            ? Array.from(new Set([...refs, reference]))
            : refs.filter((value) => value !== reference),
      };
    } else return Response.json({ error: 'Choose a valid evidence-link action.' }, { status: 422 });
    const value = { ...record, ...changes };
    const updated =
      kind === 'person'
        ? await operations.updatePerson(access, handle, value)
        : kind === 'family'
          ? await operations.updateFamily(access, handle, value)
          : await operations.updateEvent(access, handle, value);
    return Response.json(
      { record: updated },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}
