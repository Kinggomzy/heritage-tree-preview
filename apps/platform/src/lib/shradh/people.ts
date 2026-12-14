/** Life dates of the people in a tree, and who is being remembered. */
import type { GenealogyDate } from '../gramps/dates';
import { exactDay } from '../hindu/shradh';
import { findRelatives, type KinGraph, type KinPerson } from '../kinship';
import type { Entry } from '../profile/visibility';

export type NativeEvent = {
  handle: string;
  type?: unknown;
  date?: GenealogyDate & { sortval?: number };
  place?: string;
  description?: string;
};
export type NativePerson = KinPerson & { event_ref_list?: Array<{ ref?: string }> };

export const eventType = (event: NativeEvent) =>
  typeof event.type === 'string'
    ? event.type
    : String((event.type as { string?: string } | undefined)?.string ?? '') || 'Event';

export function lifeEvents(person: NativePerson, events: Map<string, NativeEvent>) {
  const own = (person.event_ref_list ?? []).flatMap((ref) => events.get(ref.ref ?? '') ?? []);
  return {
    birth: own.find((event) => eventType(event) === 'Birth'),
    death: own.find((event) => eventType(event) === 'Death'),
  };
}

/** Deceased people with an exact date of death who follow Hindu custom. */
export function remembered(
  person: NativePerson,
  events: Map<string, NativeEvent>,
  entries: Entry[],
  chosen: boolean,
) {
  const day = exactDay(lifeEvents(person, events).death?.date);
  if (!day) return null;
  const hindu = entries.some((entry) => entry.key === 'religion' && entry.value === 'Hinduism');
  return hindu || chosen ? day : null;
}

const NEAREST = 3;
/** Relatives still living, nearest first: partner, children and siblings before cousins. */
export function livingRelatives(
  graph: KinGraph,
  handle: string,
  events: Map<string, NativeEvent>,
  now = new Date().getUTCFullYear(),
) {
  return findRelatives(graph, handle)
    .filter((relative) => relative.distance <= NEAREST)
    .filter((relative) => {
      const { birth, death } = lifeEvents(
        graph.people.get(relative.handle) as NativePerson,
        events,
      );
      const born = Number(birth?.date?.dateval?.[2] ?? 0);
      return !death && (!born || now - born < 110);
    })
    .sort((a, b) => a.distance - b.distance || b.generation - a.generation);
}

const dayNumber = (event?: NativeEvent) => {
  const [day = 0, month = 0, year = 0] = (event?.date?.dateval ?? []) as number[];
  return year ? year * 10_000 + month * 100 + day : undefined;
};

/** Adds each person's birth and death dates as YYYYMMDD, where recorded. */
export function withBirth<T extends NativePerson>(people: T[], events: NativeEvent[]): T[] {
  const byHandle = new Map(events.map((event) => [event.handle, event]));
  return people.map((person) => {
    const { birth, death } = lifeEvents(person, byHandle);
    return { ...person, born: dayNumber(birth), died: death ? (dayNumber(death) ?? 0) : undefined };
  });
}

/** Adds each family's marriage date, so the latest marriage can be shown first. */
export function withMarriage<T extends { event_ref_list?: Array<{ ref?: string }> }>(
  families: T[],
  events: NativeEvent[],
): Array<T & { married?: number }> {
  const byHandle = new Map(events.map((event) => [event.handle, event]));
  return families.map((family) => ({
    ...family,
    married: dayNumber(
      (family.event_ref_list ?? [])
        .flatMap((ref) => byHandle.get(ref.ref ?? '') ?? [])
        .find((event) => eventType(event) === 'Marriage'),
    ),
  }));
}
