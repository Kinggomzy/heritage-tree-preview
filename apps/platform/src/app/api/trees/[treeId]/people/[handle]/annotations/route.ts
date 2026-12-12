import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { grampsRequest, type GrampsRecord } from '@/lib/gramps/client';

type Context = { params: Promise<{ treeId: string; handle: string }> };
type Note = GrampsRecord & {
  text?: { string?: string; tags?: unknown[] };
  type?: unknown;
  change?: number;
};
type Tag = GrampsRecord & { name?: string; color?: string };
function failure(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code === 'AUTH_REQUIRED')
    return Response.json({ error: 'Sign in to open person notes and tags.' }, { status: 401 });
  if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
    return Response.json({ error: 'Your account cannot perform this action.' }, { status: 403 });
  if (code.includes('409'))
    return Response.json(
      { error: 'This record changed. Reload the profile before continuing.' },
      { status: 409 },
    );
  return Response.json(
    { error: 'Notes and tags are unavailable. Check the profile before trying again.' },
    { status: 502 },
  );
}
export async function GET(_request: Request, { params }: Context) {
  try {
    const { treeId, handle } = await params;
    const access = await resolveTreeAccess(treeId);
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const person = await new GenealogyOperations(broker).getPerson(access, handle);
    const data = await broker.withTreeSession(access, async (token) => {
      const notes: Note[] = [];
      const references = person.note_list || [];
      for (let offset = 0; offset < references.length; offset += 6) {
        const batch = await Promise.all(
          references.slice(offset, offset + 6).map(async (ref) => {
            try {
              return await grampsRequest<Note>(`/api/notes/${encodeURIComponent(ref)}/`, token);
            } catch (error) {
              if (error instanceof Error && error.message.endsWith(': 404')) return null;
              throw error;
            }
          }),
        );
        for (const note of batch) if (note) notes.push(note);
      }
      const tags = await grampsRequest<Tag[]>('/api/tags/', token);
      return {
        notes: notes.map((note) => ({
          handle: note.handle,
          text: note.text?.string || '',
          styled: Boolean(note.text?.tags?.length),
          private: Boolean(note.private),
          change: note.change,
        })),
        tags: tags
          .filter(
            (tag) =>
              hasTreeCapability(access.role, 'edit') || person.tag_list?.includes(tag.handle),
          )
          .map((tag) => ({ handle: tag.handle, name: tag.name || 'Unnamed tag' })),
        attachedTags: person.tag_list || [],
      };
    });
    return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request, { params }: Context) {
  let created: { kind: 'note' | 'tag'; handle: string } | undefined;
  try {
    const { treeId, handle } = await params;
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const body = await request.json().catch(() => null);
    if (!body || !Number.isInteger(body.expectedChange))
      return Response.json({ error: 'Reload this profile before editing.' }, { status: 409 });
    const broker = new SyncTokenGrampsBroker(async () => access.syncToken);
    const operations = new GenealogyOperations(broker);
    const person = (await operations.getPerson(access, handle)) as Awaited<
      ReturnType<typeof operations.getPerson>
    > & { change?: number };
    if (person.change !== body.expectedChange)
      return Response.json(
        { error: 'This person changed. Reload the profile before editing.' },
        { status: 409 },
      );
    const action = body.action;
    let changes: Record<string, unknown> | undefined;
    await broker.withTreeSession(access, async (token) => {
      if (action === 'create-note' || action === 'create-tag') {
        const kind = action === 'create-note' ? 'note' : 'tag';
        if (typeof body.operationId !== 'string' || !/^[a-f0-9]{32}$/.test(body.operationId))
          throw new Error('VALIDATION:Reload the form before creating this record.');
        const text = typeof body.text === 'string' ? body.text.trim() : '';
        if (!text || text.length > (kind === 'note' ? 100_000 : 100))
          throw new Error(
            'VALIDATION:Enter a non-empty note (up to 100,000 characters) or tag name (up to 100 characters).',
          );
        let existing: Note | Tag | undefined;
        try {
          existing = await grampsRequest<Note | Tag>(`/api/${kind}s/${body.operationId}/`, token);
        } catch (error) {
          if (!(error instanceof Error) || !error.message.endsWith(': 404')) throw error;
        }
        if (existing) {
          const matches =
            kind === 'note'
              ? (existing as Note).text?.string === text &&
                Boolean(existing.private) === Boolean(body.private)
              : (existing as Tag).name === text;
          if (!matches)
            throw new Error(
              'VALIDATION:This saved draft already created a different record. Reload the profile before creating another.',
            );
        } else {
          const value =
            kind === 'note'
              ? {
                  handle: body.operationId,
                  text: { string: text, tags: [] },
                  private: body.private === true,
                  type: 'Person Note',
                  format: 0,
                }
              : { handle: body.operationId, name: text, color: '#1f1f6a6a5757', priority: 0 };
          await grampsRequest(`/api/${kind}s/`, token, {
            method: 'POST',
            body: JSON.stringify(value),
          });
        }
        created = { kind, handle: body.operationId };
        changes =
          kind === 'note'
            ? { note_list: Array.from(new Set([...(person.note_list || []), body.operationId])) }
            : { tag_list: Array.from(new Set([...(person.tag_list || []), body.operationId])) };
      } else if (
        ['attach-note', 'detach-note', 'update-note', 'attach-tag', 'detach-tag'].includes(action)
      ) {
        const ref = typeof body.reference === 'string' ? body.reference : '';
        if (!ref || ref.length > 100) throw new Error('VALIDATION:Choose a valid note or tag.');
        const kind = action.endsWith('tag') ? 'tag' : 'note';
        const item = await grampsRequest<Note | Tag>(
          `/api/${kind}s/${encodeURIComponent(ref)}/`,
          token,
        );
        if (action === 'update-note') {
          if (!person.note_list?.includes(ref))
            throw new Error('VALIDATION:This note is not attached to this person.');
          const note = item as Note;
          if (note.change !== body.expectedNoteChange) throw new Error('CHANGED');
          if (
            typeof body.text !== 'string' ||
            !body.text.trim() ||
            body.text.length > 100_000 ||
            typeof body.private !== 'boolean'
          )
            throw new Error('VALIDATION:Enter a note of up to 100,000 characters.');
          if (note.text?.tags?.length && body.plainTextAcknowledged !== true)
            throw new Error('VALIDATION:Confirm replacement of the existing text formatting.');
          await grampsRequest(`/api/notes/${encodeURIComponent(ref)}/`, token, {
            method: 'PUT',
            body: JSON.stringify({
              ...note,
              private: body.private,
              text: { ...note.text, string: body.text.trim(), tags: [] },
            }),
          });
        } else {
          const key = kind === 'tag' ? 'tag_list' : 'note_list';
          const current = person[key] || [];
          changes = {
            [key]: action.startsWith('detach')
              ? current.filter((value) => value !== ref)
              : Array.from(new Set([...current, ref])),
          };
        }
      } else throw new Error('VALIDATION:Choose a supported note or tag action.');
    });
    const updated = changes
      ? await operations.updatePerson(access, handle, { ...person, ...changes })
      : person;
    return Response.json(
      { person: updated },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (created)
      return Response.json(
        {
          error:
            'The record was created, but its attachment could not be confirmed. Retry attachment rather than creating it again.',
          pendingAttachment: created,
        },
        { status: 502 },
      );
    if (code.startsWith('VALIDATION:'))
      return Response.json({ error: code.slice(11) }, { status: 422 });
    if (code === 'CHANGED')
      return Response.json(
        { error: 'This note changed. Reload notes before editing it.' },
        { status: 409 },
      );
    return failure(error);
  }
}
