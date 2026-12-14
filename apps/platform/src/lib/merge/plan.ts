/** What a merge would copy and how it joins the receiving tree. Pure; nothing is written here. */
import { buildGraph, personName, type KinFamily, type KinPerson } from '../kinship';
import { lifeEvents, type NativeEvent, type NativePerson } from '../shradh/people';

export const SCOPES = {
  all: 'The whole tree',
  descendants: 'One person and their descendants',
  ancestors: 'One person and their ancestors',
  branch: 'One person, ancestors and descendants',
} as const;
export type Scope = {
  kind: keyof typeof SCOPES;
  person?: string;
  /** Generations above or below the person. */
  depth: number;
  includePrivate: boolean;
};

export type MergePerson = NativePerson &
  KinPerson & {
    private?: boolean;
    family_list?: string[];
    parent_family_list?: string[];
  };
export type MergeFamily = KinFamily & {
  handle: string;
  private?: boolean;
  type?: unknown;
  event_ref_list?: Array<{ ref?: string }>;
};
export type MergeEvent = NativeEvent & { private?: boolean };
export type MergePlace = {
  handle: string;
  name?: { value?: string };
  title?: string;
  private?: boolean;
};

const year = (person: MergePerson, events: Map<string, MergeEvent>) =>
  Number((lifeEvents(person, events).birth?.date?.dateval as number[] | undefined)?.[2] ?? 0);

export function scopeHandles(
  people: MergePerson[],
  families: MergeFamily[],
  scope: Scope,
): Set<string> {
  let chosen: string[];
  if (scope.kind === 'all') chosen = people.map((person) => person.handle);
  else {
    const graph = buildGraph(people, families);
    const found = new Set([scope.person!]);
    const walk = (next: (handle: string) => string[]) => {
      let edge = [scope.person!];
      for (let step = 0; step < scope.depth && edge.length; step++) {
        edge = edge.flatMap(next);
        edge.forEach((handle) => found.add(handle));
      }
    };
    if (scope.kind !== 'ancestors') walk((handle) => graph.children.get(handle) ?? []);
    if (scope.kind !== 'descendants')
      walk((handle) => (graph.parents.get(handle) ?? []).map((parent) => parent.handle));
    // Descendants come with the people they married; an ancestor list is bloodline only.
    if (scope.kind !== 'ancestors')
      for (const handle of [...found])
        for (const partner of graph.partners.get(handle) ?? []) found.add(partner);
    chosen = [...found];
  }
  const allowed = new Set(
    people
      .filter((person) => scope.includePrivate || !person.private)
      .map((person) => person.handle),
  );
  return new Set(chosen.filter((handle) => allowed.has(handle)));
}

const simple = (person: MergePerson) =>
  personName(person).toLocaleLowerCase().replace(/\s+/g, ' ').trim();

export type Summary = { handle: string; name: string; year: number };
export const summarise = (person: MergePerson, events: Map<string, MergeEvent>): Summary => ({
  handle: person.handle,
  name: personName(person),
  year: year(person, events),
});

/** Same name, gender and (where both are known) birth year. Suggestions; a person confirms them. */
export function suggestMatches(
  source: MergePerson[],
  sourceEvents: Map<string, MergeEvent>,
  target: MergePerson[],
  targetEvents: Map<string, MergeEvent>,
) {
  const taken = new Set<string>();
  return source.flatMap((person) => {
    const born = year(person, sourceEvents);
    const match = target.find((other) => {
      const otherBorn = year(other, targetEvents);
      return (
        !taken.has(other.handle) &&
        other.gender === person.gender &&
        simple(other) === simple(person) &&
        (!born || !otherBorn || born === otherBorn)
      );
    });
    if (!match) return [];
    taken.add(match.handle);
    return [{ source: person.handle, target: match.handle }];
  });
}

type Source = {
  people: MergePerson[];
  families: MergeFamily[];
  events: Map<string, MergeEvent>;
  places: Map<string, MergePlace>;
};

export function planMerge(
  source: Source,
  target: { people: MergePerson[]; families: MergeFamily[] },
  included: Set<string>,
  matches: Array<{ source: string; target: string }>,
  includePrivate: boolean,
  newHandle: () => string,
) {
  const shown = <T extends { private?: boolean }>(record: T | undefined) =>
    record && (includePrivate || !record.private) ? record : undefined;
  const existing = new Map(target.people.map((person) => [person.handle, person]));
  const handles = new Map<string, string>();
  const matched = new Set<string>();
  for (const match of matches)
    if (included.has(match.source) && existing.has(match.target)) {
      handles.set(match.source, match.target);
      matched.add(match.source);
    }
  const added = source.people.filter(
    (person) => included.has(person.handle) && !matched.has(person.handle),
  );
  for (const person of added) handles.set(person.handle, newHandle());

  const objects: Array<Record<string, unknown>> = [];
  const places = new Map<string, string>();
  const events = new Map<string, string>();
  const copyPlace = (handle: string | undefined) => {
    const place = shown(source.places.get(handle ?? ''));
    if (!place) return undefined;
    let copy = places.get(place.handle);
    if (!copy) {
      copy = newHandle();
      places.set(place.handle, copy);
      const value = place.name?.value ?? place.title ?? '';
      objects.push({
        _class: 'Place',
        handle: copy,
        title: value,
        name: { _class: 'PlaceName', value },
        private: Boolean(place.private),
      });
    }
    return copy;
  };
  const copyEvent = (event: MergeEvent | undefined) => {
    const found = shown(event);
    if (!found) return undefined;
    let copy = events.get(found.handle);
    if (!copy) {
      copy = newHandle();
      events.set(found.handle, copy);
      objects.push({
        _class: 'Event',
        handle: copy,
        type: found.type,
        date: found.date,
        description: found.description ?? '',
        place: copyPlace(found.place) ?? '',
        private: Boolean(found.private),
      });
    }
    return copy;
  };
  const eventRef = (ref: string, role = 'Primary') => ({ _class: 'EventRef', ref, role });

  const familyList = new Map<string, string[]>();
  const parentList = new Map<string, string[]>();
  const push = (map: Map<string, string[]>, key: string, value: string) =>
    map.set(key, [...(map.get(key) ?? []), value]);
  const childUpdates: Array<{ family: string; children: string[] }> = [];
  const conflicts: string[] = [];
  const hasParents = new Set(
    target.families.flatMap((family) => (family.child_ref_list ?? []).map((child) => child.ref)),
  );
  let families = 0;

  for (const family of source.families) {
    if (!shown(family)) continue;
    const father = handles.get(family.father_handle ?? '');
    const mother = handles.get(family.mother_handle ?? '');
    const children = (family.child_ref_list ?? []).flatMap((child) => {
      const handle = handles.get(child.ref ?? '');
      return handle ? [{ handle, from: child.ref! }] : [];
    });
    if ((father ? 1 : 0) + (mother ? 1 : 0) + children.length < 2) continue;
    const same = target.families.find(
      (other) =>
        (father || mother) &&
        (other.father_handle || undefined) === father &&
        (other.mother_handle || undefined) === mother,
    );
    const already = new Set((same?.child_ref_list ?? []).map((child) => child.ref));
    // A matched child who already has other parents is reported, not given a second set.
    const joining = children.filter((child) => {
      if (already.has(child.handle)) return false;
      if (matched.has(child.from) && hasParents.has(child.handle)) {
        conflicts.push(personName(existing.get(child.handle)));
        return false;
      }
      return true;
    });
    let handle: string;
    if (same) {
      handle = same.handle;
      if (joining.length)
        childUpdates.push({ family: handle, children: joining.map((child) => child.handle) });
    } else {
      // A new family needs at least two of its people.
      if ((father ? 1 : 0) + (mother ? 1 : 0) + joining.length < 2) continue;
      handle = newHandle();
      families++;
      const marriages = (family.event_ref_list ?? []).flatMap((ref) => {
        const copy = copyEvent(source.events.get(ref.ref ?? ''));
        return copy ? [eventRef(copy, 'Family')] : [];
      });
      objects.push({
        _class: 'Family',
        handle,
        father_handle: father ?? null,
        mother_handle: mother ?? null,
        child_ref_list: joining.map((child) => ({
          _class: 'ChildRef',
          ref: child.handle,
          frel: 'Birth',
          mrel: 'Birth',
        })),
        type: family.type ?? 'Unknown',
        event_ref_list: marriages,
        private: Boolean(family.private),
      });
      if (father) push(familyList, father, handle);
      if (mother) push(familyList, mother, handle);
    }
    for (const child of joining) push(parentList, child.handle, handle);
  }

  const profiles: Array<{ from: string; to: string }> = [];
  for (const person of added) {
    const handle = handles.get(person.handle)!;
    const { birth, death } = lifeEvents(person, source.events);
    const born = copyEvent(birth);
    const died = copyEvent(death);
    const refs = [born, died].flatMap((ref) => (ref ? [eventRef(ref)] : []));
    const name = person.primary_name;
    objects.push({
      _class: 'Person',
      handle,
      gender: person.gender,
      private: Boolean(person.private),
      primary_name: {
        _class: 'Name',
        first_name: name?.first_name ?? '',
        surname_list: (name?.surname_list ?? []).map((item) => ({
          _class: 'Surname',
          surname: item.surname ?? '',
        })),
        type: 'Birth Name',
      },
      event_ref_list: refs,
      birth_ref_index: born ? 0 : -1,
      death_ref_index: died ? (born ? 1 : 0) : -1,
      family_list: familyList.get(handle) ?? [],
      parent_family_list: parentList.get(handle) ?? [],
    });
    profiles.push({ from: person.handle, to: handle });
  }

  const personUpdates = [...matched].flatMap((from) => {
    const handle = handles.get(from)!;
    const spouseIn = familyList.get(handle) ?? [];
    const childIn = parentList.get(handle) ?? [];
    return spouseIn.length || childIn.length ? [{ handle, spouseIn, childIn }] : [];
  });

  // Gramps checks references as it adds, so people must be written before their families.
  const order = ['Place', 'Event', 'Person', 'Family'];
  objects.sort((a, b) => order.indexOf(String(a._class)) - order.indexOf(String(b._class)));

  return {
    objects,
    childUpdates,
    personUpdates,
    profiles,
    conflicts,
    counts: { people: added.length, linked: matched.size, families },
  };
}

const words = (name: string) => name.toLowerCase().split(/\s+/).filter(Boolean);

/** Finds people sharing a part of a name, nearest birth year first, without scanning all of them. */
export function likelyFinder<T extends { name: string; year: number }>(people: T[]) {
  const byWord = new Map<string, T[]>();
  for (const person of people)
    for (const word of new Set(words(person.name)))
      byWord.set(word, [...(byWord.get(word) ?? []), person]);
  return (wanted: { name: string; year: number }, limit = 15) => {
    const shared = new Map<T, number>();
    for (const word of new Set(words(wanted.name)))
      for (const person of byWord.get(word) ?? [])
        shared.set(person, (shared.get(person) ?? 0) + 1);
    const gap = (person: T) =>
      person.year && wanted.year ? Math.abs(person.year - wanted.year) : 999;
    return [...shared]
      .sort(([a, x], [b, y]) => y - x || gap(a) - gap(b))
      .slice(0, limit)
      .map(([person]) => person);
  };
}
