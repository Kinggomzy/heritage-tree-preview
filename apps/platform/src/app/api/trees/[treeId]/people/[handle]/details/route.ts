import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import {
  personDetailSections,
  detailFieldLimit,
  safePersonUrl,
  type DetailItem,
  type PersonDetailRecord,
  type PersonDetailSection,
} from '@/lib/gramps/person-details';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ treeId: string; handle: string }> },
) {
  try {
    const { treeId, handle } = await params;
    const access = await resolveTreeAccess(treeId);
    assertTreeCapability(access.role, 'edit');
    const body = await request.json().catch(() => null);
    if (!body || !Number.isInteger(body.expectedChange))
      return Response.json({ error: 'Reload this profile before editing.' }, { status: 409 });
    const operations = new GenealogyOperations(
      new SyncTokenGrampsBroker(async () => access.syncToken),
    );
    const person = await operations.getPerson(access, handle);
    const current = person as typeof person & PersonDetailRecord;
    if (current.change !== body.expectedChange)
      return Response.json(
        { error: 'This record changed. Reload the profile before saving your changes.' },
        { status: 409 },
      );
    let changes: Record<string, unknown>;
    if (body.section === 'identity') {
      if (![0, 1, 2].includes(body.gender) || typeof body.private !== 'boolean')
        return Response.json(
          { error: 'Choose a valid recorded sex and privacy setting.' },
          { status: 422 },
        );
      changes = { gender: body.gender, private: body.private };
    } else {
      if (!Object.hasOwn(personDetailSections, body.section))
        return Response.json({ error: 'Unknown person detail section.' }, { status: 422 });
      const section = body.section as PersonDetailSection;
      const items = current[section] || [];
      const index = body.index;
      if (index !== undefined && (!Number.isInteger(index) || index < 0 || index >= items.length))
        return Response.json(
          { error: 'This detail is no longer available. Reload the profile.' },
          { status: 409 },
        );
      if (body.action === 'remove') {
        if (index === undefined)
          return Response.json({ error: 'Choose a detail to remove.' }, { status: 422 });
        changes = { [section]: items.filter((_item, position) => position !== index) };
      } else if (body.action === 'save') {
        if (items.length >= 500 && index === undefined)
          return Response.json(
            { error: 'This section already contains 500 entries.' },
            { status: 422 },
          );
        const input = body.fields;
        if (
          !input ||
          typeof input !== 'object' ||
          Array.isArray(input) ||
          typeof input.private !== 'boolean'
        )
          return Response.json({ error: 'Enter valid detail fields.' }, { status: 422 });
        const values: Record<string, string> = {};
        for (const field of personDetailSections[section].fields) {
          const raw = input[field.key];
          if (typeof raw !== 'string' || raw.length > detailFieldLimit(field.key))
            return Response.json(
              { error: `Enter ${field.label.toLowerCase()} within the allowed length.` },
              { status: 422 },
            );
          values[field.key] = raw.trim();
          if ('required' in field && field.required && !values[field.key])
            return Response.json({ error: `${field.label} is required.` }, { status: 422 });
        }
        if (section === 'alternate_names' && !values.first_name && !values.surname)
          return Response.json({ error: 'Enter a first name or surname.' }, { status: 422 });
        if (section === 'address_list' && !Object.values(values).some(Boolean))
          return Response.json({ error: 'Enter at least one address detail.' }, { status: 422 });
        if (section === 'urls' && !safePersonUrl(values.path))
          return Response.json(
            { error: 'Use a valid http://, https:// or mailto: link.' },
            { status: 422 },
          );
        const original: DetailItem = index === undefined ? {} : items[index];
        const next: DetailItem = { ...original, private: input.private };
        for (const [key, value] of Object.entries(values)) {
          if (key === 'kind') {
            if (value) next.type = value;
          } else if (key === 'surname') {
            const surnames = original.surname_list as Array<Record<string, unknown>> | undefined;
            next.surname_list = surnames?.length
              ? [{ ...surnames[0], surname: value }, ...surnames.slice(1)]
              : value
                ? [{ surname: value }]
                : [];
          } else next[key] = value;
        }
        changes = {
          [section]:
            index === undefined
              ? [...items, next]
              : items.map((item, position) => (position === index ? next : item)),
        };
      } else return Response.json({ error: 'Choose a valid edit action.' }, { status: 422 });
    }
    const updated = await operations.updatePerson(access, handle, { ...person, ...changes });
    return Response.json(
      { person: updated },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    if (code === 'AUTH_REQUIRED')
      return Response.json({ error: 'Sign in to edit this person.' }, { status: 401 });
    if (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(code) || code.includes('role cannot'))
      return Response.json({ error: 'Your account cannot edit this person.' }, { status: 403 });
    if (code.includes('409'))
      return Response.json(
        { error: 'This record changed. Reload the profile before saving.' },
        { status: 409 },
      );
    console.error('Person details could not be saved.');
    return Response.json(
      { error: 'The detail could not be saved. Check the profile before trying again.' },
      { status: 502 },
    );
  }
}
