/**
 * What the public may see of a tree. Everything here is decided on the server, from the person's
 * own setting first and a cautious default second. Nothing hidden is ever sent to the browser.
 */
import type { KinFamily, KinPerson } from '../kinship';

export const PUBLIC_LEVELS = ['public', 'placeholder', 'hidden'] as const;
/** public: name and years. placeholder: "Private member", no details. hidden: not shown at all. */
export type PublicLevel = (typeof PUBLIC_LEVELS)[number];

export const PLACEHOLDER_NAME = 'Private member';

export type PublicPerson = KinPerson & { placeholder?: boolean };

/** Gramps marks records private with `private`; the person may also carry a custom setting. */
type Source = KinPerson & { private?: boolean };

/**
 * A person's level when nobody has chosen one: people who have died are shown by name,
 * everyone else, including anyone whose death is unknown, appears only as a private member.
 */
export function defaultLevel(person: Source): PublicLevel {
  if (person.private === true) return 'hidden';
  return person.died !== undefined ? 'public' : 'placeholder';
}

export function effectiveLevel(person: Source, chosen?: PublicLevel): PublicLevel {
  // A record marked private in the tree is never public, whatever else was chosen.
  if (person.private === true) return 'hidden';
  return chosen ?? defaultLevel(person);
}

const yearOnly = (date?: number) => (date ? Math.floor(date / 10_000) * 10_000 + 101 : date);

function present(person: Source, level: PublicLevel): PublicPerson | null {
  if (level === 'hidden') return null;
  if (level === 'placeholder')
    return {
      handle: person.handle,
      gender: 2,
      primary_name: { first_name: PLACEHOLDER_NAME },
      placeholder: true,
    };
  return {
    handle: person.handle,
    gender: person.gender,
    primary_name: {
      first_name: person.primary_name?.first_name,
      surname_list: (person.primary_name?.surname_list ?? []).map((item) => ({
        surname: item.surname,
      })),
    },
    // Years are enough to place someone in time; exact dates stay in the tree.
    born: yearOnly(person.born),
    ...(person.died !== undefined ? { died: yearOnly(person.died) ?? 0 } : {}),
  };
}

export function publicView(
  people: Source[],
  families: Array<KinFamily & { private?: boolean }>,
  chosen: ReadonlyMap<string, PublicLevel> = new Map(),
): { people: PublicPerson[]; families: KinFamily[]; named: number } {
  const shown = new Map<string, PublicPerson>();
  for (const person of people) {
    const view = present(person, effectiveLevel(person, chosen.get(person.handle)));
    if (view) shown.set(person.handle, view);
  }
  const keep = (handle?: string) => (handle && shown.has(handle) ? handle : undefined);
  const visibleFamilies: KinFamily[] = [];
  for (const family of families) {
    if (family.private === true) continue;
    const father_handle = keep(family.father_handle);
    const mother_handle = keep(family.mother_handle);
    const child_ref_list = (family.child_ref_list ?? []).filter((child) => keep(child.ref));
    if ((father_handle ? 1 : 0) + (mother_handle ? 1 : 0) + child_ref_list.length < 2) continue;
    visibleFamilies.push({
      father_handle,
      mother_handle,
      child_ref_list: child_ref_list.map(({ ref }) => ({ ref })),
      married: yearOnly(family.married),
    });
  }
  const list = [...shown.values()];
  return {
    people: list,
    families: visibleFamilies,
    named: list.filter((p) => !p.placeholder).length,
  };
}

/** The most common surnames among the named people, for a short preview. */
export function topSurnames(people: PublicPerson[], count = 3): string[] {
  const tally = new Map<string, number>();
  for (const person of people) {
    if (person.placeholder) continue;
    for (const item of person.primary_name?.surname_list ?? []) {
      const name = item.surname?.trim();
      if (name) tally.set(name, (tally.get(name) ?? 0) + 1);
    }
  }
  return [...tally.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, count)
    .map(([name]) => name);
}
