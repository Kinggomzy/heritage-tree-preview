/** Life events, marriages and remembrances of one person, with the family members they name. */
import { dateLabel } from '../gramps/dates';
import { KINDS, type Kind } from '../hindu/shradh';
import { findRelatives, personName, type KinFamily, type KinGraph } from '../kinship';
import { eventType, lifeEvents, type NativeEvent, type NativePerson } from '../shradh/people';
import type { ShradhRecord } from '../shradh/server';
import type { Entry } from './visibility';

export type Named = { handle: string; name: string; relation?: string; steps?: string[] };
export type TimelineItem = {
  handle: string;
  type: string;
  date: string;
  /** YYYYMMDD, for ordering. */
  sort: number;
  place: string;
  description: string;
  people?: Named[];
  /** Set on Shradh and other rites recorded by the family. */
  record?: {
    id: number;
    rites: string[];
    food: string;
    officiant: string;
    performedBy: string;
    notes: string;
  };
};
export type Marriage = {
  partner: Named;
  date: string;
  sort: number;
  place: string;
  gotra: string;
};

export type NativeFamily = KinFamily & {
  handle?: string;
  event_ref_list?: Array<{ ref?: string }>;
};

export const sortKey = (event?: NativeEvent) => {
  const [day = 0, month = 0, year = 0] = (event?.date?.dateval ?? []) as number[];
  return year * 10_000 + month * 100 + day;
};

const partnerIn = (family: KinFamily, handle: string) =>
  family.father_handle === handle
    ? family.mother_handle
    : family.mother_handle === handle
      ? family.father_handle
      : undefined;

type Context = {
  graph: KinGraph;
  families: NativeFamily[];
  events: Map<string, NativeEvent>;
  places: Map<string, string>;
};

const marriageEvent = (family: NativeFamily, events: Map<string, NativeEvent>) =>
  (family.event_ref_list ?? [])
    .flatMap((ref) => events.get(ref.ref ?? '') ?? [])
    .find((event) => eventType(event) === 'Marriage');

const item = (
  context: Context,
  handle: string,
  type: string,
  event: NativeEvent | undefined,
  extra: Partial<TimelineItem> = {},
): TimelineItem => ({
  handle,
  type,
  date: event?.date ? dateLabel(event.date) : '',
  sort: sortKey(event),
  place: context.places.get(event?.place ?? '') ?? '',
  description: event?.description ?? '',
  ...extra,
});

/** The most recent marriage comes first; undated ones keep the order they were recorded in. */
export function marriagesOf(context: Context, handle: string, entries: Entry[]): Marriage[] {
  const given = (key: string, partner: string) =>
    entries.find((entry) => entry.key === key && entry.label === partner)?.value ?? '';
  return context.families
    .map((family, order) => ({ family, order }))
    .flatMap(({ family, order }) => {
      const other = partnerIn(family, handle);
      const partner = other ? context.graph.people.get(other) : undefined;
      if (!other || !partner) return [];
      const event = marriageEvent(family, context.events);
      const typed = given('marriageDate', other);
      return [
        {
          order,
          marriage: {
            partner: { handle: other, name: personName(partner) },
            date: typed || (event?.date ? dateLabel(event.date) : ''),
            // A typed date is ordered by its year when it has one.
            sort: sortKey(event) || Number(typed.match(/\b(1[5-9]|20)\d\d\b/)?.[0] ?? 0) * 10_000,
            place: context.places.get(event?.place ?? '') ?? '',
            gotra: given('marriageGotra', other),
          },
        },
      ];
    })
    .sort((a, b) => b.marriage.sort - a.marriage.sort || b.order - a.order)
    .map((entry) => entry.marriage);
}

/** Marriages, children's births and the loss of partners and parents. */
export function familyTimeline(context: Context, handle: string): TimelineItem[] {
  const relations = new Map(
    findRelatives(context.graph, handle).map((relative) => [relative.handle, relative]),
  );
  const named = (other: string): Named => ({
    handle: other,
    name: personName(context.graph.people.get(other)),
    relation: relations.get(other)?.title,
    steps: relations.get(other)?.steps,
  });
  const found: TimelineItem[] = [];
  for (const marriage of marriagesOf(context, handle, []))
    if (marriage.sort)
      found.push({
        handle: `marriage-${marriage.partner.handle}`,
        type: 'Marriage',
        date: marriage.date,
        sort: marriage.sort,
        place: marriage.place,
        description: '',
        people: [named(marriage.partner.handle)],
      });
  const life = (other: string): ReturnType<typeof lifeEvents> => {
    const person = context.graph.people.get(other) as NativePerson | undefined;
    return person ? lifeEvents(person, context.events) : { birth: undefined, death: undefined };
  };
  for (const child of context.graph.children.get(handle) ?? []) {
    const { birth } = life(child);
    if (birth)
      found.push(
        item(context, `birth-${child}`, 'Child born', birth, {
          description: '',
          people: [named(child)],
        }),
      );
  }
  const own = life(handle);
  const lost = [
    ...(context.graph.parents.get(handle) ?? []).map((parent) => parent.handle),
    ...(context.graph.partners.get(handle) ?? []),
  ];
  for (const other of lost) {
    const { death } = life(other);
    // Only losses within this person's lifetime belong on their timeline.
    if (!death || !sortKey(death) || (own.death && sortKey(death) > sortKey(own.death))) continue;
    found.push(
      item(context, `death-${other}`, 'Death in the family', death, {
        description: '',
        people: [named(other)],
      }),
    );
  }
  return found;
}

export function recordItem(record: ShradhRecord, graph: KinGraph): TimelineItem {
  const [year = 0, month = 0, day = 0] = record.date.split('-').map(Number);
  return {
    handle: `record-${record.id}`,
    type: KINDS[record.kind as Kind] ?? 'Remembrance',
    date: dateLabel({ calendar: 0, modifier: 0, dateval: [day, month, year, false] }),
    sort: year * 10_000 + month * 100 + day,
    place: record.place ?? '',
    description: '',
    people: (record.people ?? []).flatMap((handle) => {
      const person = graph.people.get(handle);
      return person ? [{ handle, name: personName(person) }] : [];
    }),
    record: {
      id: record.id,
      rites: record.rites ?? [],
      food: record.food ?? '',
      officiant: record.officiant ?? '',
      performedBy: record.performedBy ?? '',
      notes: record.notes ?? '',
    },
  };
}
