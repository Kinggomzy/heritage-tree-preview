import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { withAdvisoryLock } from '@/lib/auth/advisory-lock';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import { validateGenealogyDate } from '@/lib/gramps/dates';
import { canReadRecord } from '@/lib/gramps/privacy';
import type { PlaceRecord, PlaceSection } from '@/lib/gramps/place-details';
import { recordVersion } from '@/lib/gramps/record-version';

class PlaceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
type Context = { params: Promise<{ treeId: string; type: string; handle: string }> };
export async function PATCH(request: Request, context: Context) {
  try {
    const { treeId, type, handle } = await context.params;
    if (type !== 'place') throw new PlaceError(404, 'Unknown record type.');
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const body = await request.json().catch(() => null);
    if (
      !body ||
      !['name', 'alt_names', 'placeref_list'].includes(body.section) ||
      !['save', 'remove'].includes(body.action)
    )
      throw new PlaceError(422, 'Choose a valid place detail action.');
    const section = body.section as PlaceSection;
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    return await withAdvisoryLock(`place-hierarchy:${treeId}`, 'PLACE_BUSY', async () => {
      const place = (await operations.getPlace(access, handle)) as PlaceRecord;
      if (!canReadRecord(access.role, place))
        throw new PlaceError(404, 'This place is unavailable.');
      if (!Number.isFinite(body.expectedChange) || place.change !== body.expectedChange)
        throw new PlaceError(409, 'This place changed. Reload it before saving these details.');
      if (body.expectedVersion !== recordVersion(place))
        throw new PlaceError(409, 'This place changed. Reload it before saving these details.');
      const list = section === 'name' ? [] : [...(place[section] || [])];
      const index = body.index === null || body.index === undefined ? list.length : body.index;
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index > list.length ||
        (body.action === 'remove' && index >= list.length)
      )
        throw new PlaceError(409, 'This detail is no longer available. Reload the place.');
      const previous = section === 'name' ? place.name || {} : list[index] || {};
      let date;
      if (body.date !== undefined) {
        try {
          date = { ...(previous.date || {}), ...validateGenealogyDate(body.date) };
        } catch (error) {
          throw new PlaceError(422, error instanceof Error ? error.message : 'Enter a valid date.');
        }
      }
      let next: Record<string, unknown> = { ...previous, ...(date ? { date } : {}) };
      if (section === 'name') {
        if (body.action !== 'save' || !date)
          throw new PlaceError(422, 'Choose Change this date to edit the primary name period.');
      } else if (body.action === 'remove') list.splice(index, 1);
      else if (section === 'alt_names') {
        if (
          typeof body.value !== 'string' ||
          !body.value.trim() ||
          body.value.length > 500 ||
          typeof body.lang !== 'string' ||
          body.lang.length > 100
        )
          throw new PlaceError(
            422,
            'Enter a historical name up to 500 characters and a language up to 100 characters.',
          );
        next = { ...next, _class: 'PlaceName', value: body.value.trim(), lang: body.lang.trim() };
        list[index] = next;
      } else {
        if (typeof body.ref !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.ref))
          throw new PlaceError(422, 'Choose a parent place.');
        if (body.ref === handle) throw new PlaceError(422, 'A place cannot contain itself.');
        // Validate the proposed connection against native parent references. Do
        // not calculate geography or rewrite any existing hierarchy metadata.
        const places = (await operations.listPlaces(access)) as PlaceRecord[];
        const byHandle = new Map(places.map((item) => [item.handle, item]));
        if (!byHandle.has(body.ref))
          throw new PlaceError(422, 'The selected parent place is unavailable.');
        const remaining = [body.ref],
          visited = new Set<string>();
        while (remaining.length) {
          const current = remaining.pop()!;
          if (current === handle)
            throw new PlaceError(
              422,
              'This connection would create a circular place hierarchy. Choose a different parent.',
            );
          if (visited.has(current)) continue;
          visited.add(current);
          const parent = byHandle.get(current);
          if (!parent)
            throw new PlaceError(
              422,
              'An existing parent connection is unavailable. Review the hierarchy before linking this place.',
            );
          for (const ref of parent.placeref_list || []) if (ref.ref) remaining.push(ref.ref);
        }
        next = { ...next, _class: 'PlaceRef', ref: body.ref };
        list[index] = next;
      }
      const record = await operations.updatePlace(access, handle, {
        ...place,
        [section]: section === 'name' ? next : list,
      });
      return NextResponse.json(
        { record, recordVersion: recordVersion(record) },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    });
  } catch (error) {
    if (error instanceof PlaceError)
      return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : '';
    if (message === 'AUTH_REQUIRED')
      return NextResponse.json({ error: 'Sign in to edit places.' }, { status: 401 });
    if (
      ['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(message) ||
      message.includes('role cannot')
    )
      return NextResponse.json(
        { error: 'Your account or role cannot edit this place.' },
        { status: 403 },
      );
    if (message === 'PLACE_BUSY')
      return NextResponse.json(
        { error: 'Another place change is being saved. Please try again.' },
        { status: 409 },
      );
    if (message === 'Gramps request failed: 404')
      return NextResponse.json(
        { error: 'A referenced place is unavailable. Reload before saving.' },
        { status: 404 },
      );
    console.error('Place detail update failed', error);
    return NextResponse.json(
      {
        error:
          'The place details could not be saved. Reload this place before retrying if the connection was lost.',
      },
      { status: 502 },
    );
  }
}
