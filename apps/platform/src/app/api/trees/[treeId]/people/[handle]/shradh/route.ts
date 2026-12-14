import { NextResponse } from 'next/server';

import { hasTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { canReadRecord } from '@/lib/gramps/privacy';
import { KINDS, RITES } from '@/lib/hindu/shradh';
import { findRelatives } from '@/lib/kinship';
import { profileFailure } from '@/lib/profile/failure';
import { treeContext } from '@/lib/profile/server';
import { addRecord, removeRecord, saveSetting, shradhRecords } from '@/lib/shradh/server';
import { phoneNumber } from '@/lib/shradh/whatsapp';

type RouteContext = { params: Promise<{ treeId: string; handle: string }> };

async function open(context: RouteContext) {
  const { treeId, handle } = await context.params;
  const access = await resolveTreeAccess(treeId);
  const tree = await treeContext(access);
  const person = tree.people.find((item) => item.handle === handle);
  const isEditor = hasTreeCapability(access.role, 'edit');
  const isFamily = Boolean(
    person &&
    findRelatives(tree.graph, handle).some(
      (item) => item.handle === tree.viewerPerson && item.distance <= 3,
    ),
  );
  const found = person && canReadRecord(access.role, person as never);
  return { access, tree, handle, found, isEditor, isFamily };
}

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status });
const short = (value: unknown, limit = 200) =>
  typeof value === 'string' ? value.trim().slice(0, limit) : '';

/** Records the rites performed. Editors and the close family may add to the history. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { access, tree, handle, found, isEditor, isFamily } = await open(context);
    if (!found) return refuse(404, 'This record is unavailable.');
    if (!isEditor && !isFamily) return refuse(403, 'Only family and editors can record rites.');
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const date = short(body?.date, 10);
    const kind = short(body?.kind, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
      return refuse(422, 'Enter the date the rites were performed.');
    if (!(kind in KINDS)) return refuse(422, 'Choose what was observed.');
    const people = Array.isArray(body?.people) ? body.people : [];
    const rites = Array.isArray(body?.rites) ? body.rites : [];
    await addRecord(access.productTreeId, {
      personHandle: handle,
      kind: kind as keyof typeof KINDS,
      date,
      place: short(body?.place),
      performedBy: short(body?.performedBy),
      people: people
        .filter((item): item is string => tree.people.some((person) => person.handle === item))
        .slice(0, 30),
      officiant: short(body?.officiant),
      rites: rites.filter((item): item is string => RITES.includes(item as string)),
      food: short(body?.food, 500),
      notes: short(body?.notes, 2000),
      createdBy: access.userId,
    });
    return NextResponse.json({ saved: true }, { status: 201 });
  } catch (error) {
    return profileFailure(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { access, handle, found, isEditor } = await open(context);
    if (!found) return refuse(404, 'This record is unavailable.');
    const id = Number(new URL(request.url).searchParams.get('record'));
    const record = (await shradhRecords(access.productTreeId, handle)).find(
      (item) => item.id === id,
    );
    if (!record) return refuse(404, 'This record is unavailable.');
    if (!isEditor && record.createdBy !== access.userId)
      return refuse(403, 'Only editors or the person who added it can remove this.');
    await removeRecord(access.productTreeId, handle, id);
    return NextResponse.json({ saved: true });
  } catch (error) {
    return profileFailure(error);
  }
}

/** The family's own tithi, reminder switch and reminder contacts for relatives without accounts. */
export async function PUT(request: Request, context: RouteContext) {
  try {
    const { access, handle, found, isEditor } = await open(context);
    if (!found) return refuse(404, 'This record is unavailable.');
    if (!isEditor) return refuse(403, 'Only editors can change Shradh settings.');
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return refuse(422, 'Check the settings.');
    const data: Parameters<typeof saveSetting>[2] = {};
    if ('tithi' in body) {
      const month = body.month === null ? null : Number(body.month);
      const tithi = body.tithi === null ? null : Number(body.tithi);
      if (
        (month === null) !== (tithi === null) ||
        (month !== null && !(Number.isInteger(month) && month >= 0 && month <= 11)) ||
        (tithi !== null && !(Number.isInteger(tithi) && tithi >= 1 && tithi <= 30))
      )
        return refuse(422, 'Choose both the month and the tithi.');
      Object.assign(data, { month, tithi });
    }
    if ('remindersOff' in body) data.remindersOff = body.remindersOff === true;
    if ('contacts' in body) {
      if (!Array.isArray(body.contacts) || body.contacts.length > 20)
        return refuse(422, 'Add at most 20 reminder contacts.');
      const contacts = [];
      for (const item of body.contacts as Array<Record<string, unknown>>) {
        const name = short(item?.name, 80);
        const email = short(item?.email, 200);
        const whatsapp = short(item?.whatsapp, 20);
        if (
          !name ||
          (!email && !whatsapp) ||
          (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) ||
          (whatsapp && !phoneNumber(whatsapp))
        )
          return refuse(
            422,
            'Each contact needs a name and a valid email or WhatsApp number with country code.',
          );
        contacts.push({ name, email, whatsapp });
      }
      data.contacts = contacts;
    }
    await saveSetting(access.productTreeId, handle, data);
    return NextResponse.json({ saved: true });
  } catch (error) {
    return profileFailure(error);
  }
}
