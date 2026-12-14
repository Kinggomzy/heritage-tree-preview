/** Stored Shradh records and settings. */
import { getPayload, type Where } from 'payload';
import config from '../../../payload.config';
import type { Kind, TithiChoice } from '../hindu/shradh';

export type ShradhRecord = {
  id: number;
  personHandle: string;
  kind: Kind;
  date: string;
  place?: string | null;
  performedBy?: string | null;
  people?: string[] | null;
  officiant?: string | null;
  rites?: string[] | null;
  food?: string | null;
  notes?: string | null;
  createdBy: string;
};
export type Contact = { name: string; email?: string; whatsapp?: string };
export type ShradhSetting = {
  id: number;
  personHandle: string;
  month?: number | null;
  tithi?: number | null;
  contacts?: Contact[] | null;
  remindersOff?: boolean | null;
};

async function find<T>(collection: 'shradh-records' | 'shradh-settings', where: Where) {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection,
    where,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  return result.docs as unknown as T[];
}

const forPerson = (treeId: string, person?: string): Where => ({
  and: [{ treeId: { equals: treeId } }, ...(person ? [{ personHandle: { equals: person } }] : [])],
});

export const shradhRecords = async (treeId: string, person?: string) =>
  (await find<ShradhRecord>('shradh-records', forPerson(treeId, person))).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
export const shradhSettings = (treeId: string, person?: string) =>
  find<ShradhSetting>('shradh-settings', forPerson(treeId, person));

export const choiceOf = (setting?: ShradhSetting): TithiChoice | null =>
  typeof setting?.month === 'number' && typeof setting.tithi === 'number'
    ? { month: setting.month, tithi: setting.tithi }
    : null;

export async function addRecord(
  treeId: string,
  data: Omit<ShradhRecord, 'id'> & { notes?: string | null },
) {
  const payload = await getPayload({ config });
  await payload.create({
    collection: 'shradh-records',
    data: { treeId, ...data },
    overrideAccess: true,
  });
}

export async function removeRecord(treeId: string, person: string, id: number) {
  const payload = await getPayload({ config });
  await payload.delete({
    collection: 'shradh-records',
    where: { and: [forPerson(treeId, person), { id: { equals: id } }] },
    overrideAccess: true,
  });
}

export async function saveSetting(
  treeId: string,
  personHandle: string,
  data: Partial<Omit<ShradhSetting, 'id' | 'personHandle'>>,
) {
  const payload = await getPayload({ config });
  const [existing] = await shradhSettings(treeId, personHandle);
  if (existing)
    await payload.update({
      collection: 'shradh-settings',
      id: existing.id,
      data,
      overrideAccess: true,
    });
  else
    await payload.create({
      collection: 'shradh-settings',
      data: { key: `${treeId}:${personHandle}`, treeId, personHandle, ...data },
      overrideAccess: true,
    });
}
