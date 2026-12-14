/**
 * Works out how everyone in a tree is related to one person. Pure functions over the
 * person and family records the viewer is already allowed to see.
 */

export type KinPerson = {
  handle: string;
  gender?: number; // Gramps: 0 female, 1 male, 2 unknown, 3 other
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
  /** Birth date as YYYYMMDD, where known; tells older from younger. */
  born?: number;
  /** Set for people who have died; 0 when the date is not recorded. */
  died?: number;
};

export type KinFamily = {
  father_handle?: string;
  mother_handle?: string;
  child_ref_list?: Array<{ ref?: string }>;
  /** Marriage date as YYYYMMDD, where known. */
  married?: number;
};

export type Side = 'paternal' | 'maternal' | 'both' | 'own';

export const GROUPS = [
  'Parents',
  'Siblings',
  'Partners',
  'Children',
  'Grandparents',
  'Great-grandparents and earlier',
  'Uncles and aunts',
  'Cousins',
  'Nieces and nephews',
  'Grandchildren and later',
  'In-laws and step-family',
] as const;
export type Group = (typeof GROUPS)[number];

export type Relative = {
  handle: string;
  name: string;
  gender: 'female' | 'male' | 'unknown';
  side: Side;
  /** Positive is older: 1 parents' generation, -1 children's. */
  generation: number;
  group: Group;
  /** Gendered term without the side, for example "Uncle". */
  term: string;
  /** Term with the side, for example "Maternal Uncle". */
  title: string;
  /** Plain-words route from the starting person, for example "Mother's brother". */
  path: string;
  /** The route as kinship steps: F M B Z S D H W, with + or - for older and younger. */
  steps: string[];
  byMarriage: boolean;
  distance: number;
};

export function personName(person?: KinPerson): string {
  const name = [
    person?.primary_name?.first_name,
    ...(person?.primary_name?.surname_list ?? []).map((item) => item.surname),
  ]
    .filter(Boolean)
    .join(' ');
  return name || 'Unnamed person';
}

export function genderOf(person?: KinPerson): Relative['gender'] {
  return person?.gender === 0 ? 'female' : person?.gender === 1 ? 'male' : 'unknown';
}

export type KinGraph = {
  people: Map<string, KinPerson>;
  parents: Map<string, Array<{ handle: string; role: 'father' | 'mother' }>>;
  children: Map<string, string[]>;
  partners: Map<string, string[]>;
};

function add<T>(map: Map<string, T[]>, key: string, value: T, same: (item: T) => boolean) {
  const list = map.get(key) ?? [];
  if (!list.some(same)) list.push(value);
  map.set(key, list);
}

export function buildGraph(people: KinPerson[], families: KinFamily[]): KinGraph {
  const graph: KinGraph = {
    people: new Map(people.map((person) => [person.handle, person])),
    parents: new Map(),
    children: new Map(),
    partners: new Map(),
  };
  const known = (handle?: string): handle is string => Boolean(handle && graph.people.has(handle));
  for (const family of families) {
    const couple = (
      [
        { handle: family.father_handle, role: 'father' as const },
        { handle: family.mother_handle, role: 'mother' as const },
      ] as const
    ).filter((parent) => known(parent.handle)) as Array<{
      handle: string;
      role: 'father' | 'mother';
    }>;
    if (couple.length === 2) {
      const [a, b] = couple;
      add(graph.partners, a.handle, b.handle, (item) => item === b.handle);
      add(graph.partners, b.handle, a.handle, (item) => item === a.handle);
    }
    for (const child of family.child_ref_list ?? []) {
      if (!known(child.ref)) continue;
      for (const parent of couple) {
        if (parent.handle === child.ref) continue;
        add(graph.parents, child.ref, parent, (item) => item.handle === parent.handle);
        add(graph.children, parent.handle, child.ref, (item) => item === child.ref);
      }
    }
  }
  // With several marriages, the most recent comes first.
  const married = (one: string, other: string) =>
    families.find(
      (family) =>
        (family.father_handle === one && family.mother_handle === other) ||
        (family.father_handle === other && family.mother_handle === one),
    )?.married ?? 0;
  for (const [handle, partners] of graph.partners)
    if (partners.length > 1) partners.sort((a, b) => married(handle, b) - married(handle, a));
  return graph;
}

const MAX_STEPS = 6;

type Blood = {
  handle: string;
  up: number;
  down: number;
  sides: Set<Side>;
  chain: string[]; // handles from the focus person to this relative
  turn: number; // index of the common ancestor in the chain
};

function bloodRelatives(graph: KinGraph, focus: string): Map<string, Blood> {
  // Every ancestor with the shortest route to it, remembering which parent the route starts with.
  const ancestors = new Map<string, { up: number; sides: Set<Side>; chain: string[] }>([
    [focus, { up: 0, sides: new Set<Side>(), chain: [focus] }],
  ]);
  let frontier = [focus];
  for (let up = 1; up <= MAX_STEPS && frontier.length; up++) {
    const next: string[] = [];
    for (const handle of frontier) {
      const from = ancestors.get(handle)!;
      for (const parent of graph.parents.get(handle) ?? []) {
        const sides: Set<Side> =
          up === 1 ? new Set([parent.role === 'father' ? 'paternal' : 'maternal']) : from.sides;
        const existing = ancestors.get(parent.handle);
        if (!existing) {
          ancestors.set(parent.handle, {
            up,
            sides: new Set(sides),
            chain: [...from.chain, parent.handle],
          });
          next.push(parent.handle);
        } else if (existing.up === up) sides.forEach((side) => existing.sides.add(side));
      }
    }
    frontier = next;
  }

  const found = new Map<string, Blood>();
  const offer = (candidate: Blood) => {
    const current = found.get(candidate.handle);
    const better =
      !current ||
      candidate.up + candidate.down < current.up + current.down ||
      (candidate.up + candidate.down === current.up + current.down && candidate.up < current.up);
    if (better) found.set(candidate.handle, candidate);
    else if (current.up === candidate.up && current.down === candidate.down)
      candidate.sides.forEach((side) => current.sides.add(side));
  };
  for (const [ancestor, info] of ancestors) {
    if (ancestor !== focus) offer({ ...stripped(info), handle: ancestor, down: 0 });
    // Walk down from this ancestor, never back through the line we climbed.
    const climbed = new Set(info.chain);
    let level = [info.chain];
    for (let down = 1; down <= MAX_STEPS && level.length; down++) {
      const nextLevel: string[][] = [];
      for (const chain of level) {
        for (const child of graph.children.get(chain[chain.length - 1]) ?? []) {
          if (climbed.has(child) || chain.includes(child)) continue;
          const route = [...chain, child];
          nextLevel.push(route);
          offer({
            handle: child,
            up: info.up,
            down,
            sides: new Set(info.sides),
            chain: route,
            turn: info.up,
          });
        }
      }
      level = nextLevel;
    }
  }
  found.delete(focus);
  return found;
}

function stripped(info: { up: number; sides: Set<Side>; chain: string[] }) {
  return { up: info.up, sides: new Set(info.sides), chain: info.chain, turn: info.up };
}

const pick = (gender: Relative['gender'], female: string, male: string, neutral: string) =>
  gender === 'female' ? female : gender === 'male' ? male : neutral;

const greats = (count: number) => 'Great-'.repeat(Math.max(0, count));
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const ORDINAL = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'];
const REMOVED = ['', 'once removed', 'twice removed', 'three times removed', 'four times removed'];

function describe(up: number, down: number, gender: Relative['gender'], half: boolean) {
  if (down === 0) {
    if (up === 1) return { group: 'Parents', term: pick(gender, 'Mother', 'Father', 'Parent') };
    const base = pick(gender, 'grandmother', 'grandfather', 'grandparent');
    return {
      group: up === 2 ? 'Grandparents' : 'Great-grandparents and earlier',
      term: capital(greats(up - 2).toLowerCase() + base),
    };
  }
  if (up === 0) {
    if (down === 1) return { group: 'Children', term: pick(gender, 'Daughter', 'Son', 'Child') };
    const base = pick(gender, 'granddaughter', 'grandson', 'grandchild');
    return {
      group: 'Grandchildren and later',
      term: capital(greats(down - 2).toLowerCase() + base),
    };
  }
  if (up === 1 && down === 1) {
    const base = pick(gender, 'Sister', 'Brother', 'Sibling');
    return { group: 'Siblings', term: half ? `Half-${base.toLowerCase()}` : base };
  }
  if (down === 1) {
    const base = pick(gender, 'aunt', 'uncle', 'uncle or aunt');
    return { group: 'Uncles and aunts', term: capital(greats(up - 2).toLowerCase() + base) };
  }
  if (up === 1) {
    const base = pick(gender, 'niece', 'nephew', 'niece or nephew');
    const prefix = down === 2 ? '' : `${greats(down - 3).toLowerCase()}grand`;
    return { group: 'Nieces and nephews', term: capital(prefix + base) };
  }
  const degree = ORDINAL[Math.min(up, down) - 1] ?? 'Distant';
  const removed = REMOVED[Math.abs(up - down)] ?? 'many times removed';
  return { group: 'Cousins', term: `${degree} cousin${removed ? ` ${removed}` : ''}` };
}

function pathWords(graph: KinGraph, blood: Blood): string {
  const words: string[] = [];
  const { chain, turn, up, down } = blood;
  const gender = (handle: string) => genderOf(graph.people.get(handle));
  const sibling = up > 0 && down > 0;
  for (let step = 1; step <= (sibling ? turn - 1 : turn); step++)
    words.push(pick(gender(chain[step]), 'mother', 'father', 'parent'));
  if (sibling) words.push(pick(gender(chain[turn + 1]), 'sister', 'brother', 'sibling'));
  for (let step = turn + (sibling ? 2 : 1); step < chain.length; step++)
    words.push(pick(gender(chain[step]), 'daughter', 'son', 'child'));
  return capital(words.join('’s '));
}

/** "+" when the first person is older than the second, "-" when younger, "" if unknown. */
function age(graph: KinGraph, one: string, other: string) {
  const [a, b] = [graph.people.get(one)?.born, graph.people.get(other)?.born];
  return !a || !b || a === b ? '' : a < b ? '+' : '-';
}

function pathSteps(graph: KinGraph, blood: Blood): string[] {
  const { chain, turn, up, down } = blood;
  const letter = (handle: string, female: string, male: string) =>
    genderOf(graph.people.get(handle)) === 'female' ? female : male;
  const sibling = up > 0 && down > 0;
  const steps: string[] = [];
  for (let step = 1; step <= (sibling ? turn - 1 : turn); step++)
    steps.push(letter(chain[step]!, 'M', 'F'));
  if (sibling) {
    const other = chain[turn + 1]!;
    steps.push(letter(other, 'Z', 'B') + age(graph, other, chain[turn - 1]!));
  }
  for (let step = turn + (sibling ? 2 : 1); step < chain.length; step++)
    steps.push(letter(chain[step]!, 'D', 'S'));
  return steps;
}

const PREFIXED: Group[] = [
  'Grandparents',
  'Great-grandparents and earlier',
  'Uncles and aunts',
  'Cousins',
  'Nieces and nephews',
  'Grandchildren and later',
  'Siblings',
];

export function findRelatives(graph: KinGraph, focus: string): Relative[] {
  if (!graph.people.has(focus)) return [];
  const blood = bloodRelatives(graph, focus);
  const result = new Map<string, Relative>();
  const ownParents = (graph.parents.get(focus) ?? []).map((parent) => parent.handle);

  for (const item of blood.values()) {
    const person = graph.people.get(item.handle)!;
    const gender = genderOf(person);
    let side: Side =
      item.sides.has('paternal') && item.sides.has('maternal')
        ? 'both'
        : (item.sides.values().next().value ?? 'own');
    let half = false;
    if (item.up === 1 && item.down === 1) {
      const theirs = (graph.parents.get(item.handle) ?? []).map((parent) => parent.handle);
      const shared = theirs.filter((handle) => ownParents.includes(handle)).length;
      half = shared === 1 && theirs.length === 2 && ownParents.length === 2;
    }
    // A brother's line counts as paternal and a sister's as maternal; the same for a
    // son's and daughter's line. Full siblings themselves belong to both sides.
    if ((item.up === 1 && item.down > 1) || (item.up === 0 && item.down > 1)) {
      const link = genderOf(graph.people.get(item.chain[item.up === 1 ? 2 : 1]));
      side = link === 'male' ? 'paternal' : link === 'female' ? 'maternal' : 'own';
    }
    if (item.up === 0 && item.down === 1) side = 'own';
    const { group, term } = describe(item.up, item.down, gender, half);
    const prefixed =
      PREFIXED.includes(group as Group) && (side === 'paternal' || side === 'maternal');
    result.set(item.handle, {
      handle: item.handle,
      name: personName(person),
      gender,
      side,
      generation: item.up - item.down,
      group: group as Group,
      term,
      title: prefixed ? `${capital(side)} ${term.charAt(0).toLowerCase()}${term.slice(1)}` : term,
      path: pathWords(graph, item),
      steps: pathSteps(graph, item),
      byMarriage: false,
      distance: item.up + item.down,
    });
  }

  const marriage = (
    handle: string,
    term: string,
    side: Side,
    generation: number,
    path: string,
    steps: string[],
    distance: number,
    group: Group = 'In-laws and step-family',
  ) => {
    if (handle === focus || result.has(handle)) return;
    const person = graph.people.get(handle)!;
    result.set(handle, {
      handle,
      name: personName(person),
      gender: genderOf(person),
      side,
      generation,
      group,
      term,
      title:
        (side === 'paternal' || side === 'maternal') && /uncle|aunt/i.test(term)
          ? `${capital(side)} ${term.charAt(0).toLowerCase()}${term.slice(1)}`
          : term,
      path,
      steps,
      byMarriage: true,
      distance,
    });
  };
  const gender = (handle: string) => genderOf(graph.people.get(handle));
  const partners = graph.partners.get(focus) ?? [];
  const spouse = (handle: string) => (gender(handle) === 'female' ? 'W' : 'H');
  for (const partner of partners)
    marriage(
      partner,
      pick(gender(partner), 'Wife', 'Husband', 'Partner'),
      'own',
      0,
      'Partner',
      [spouse(partner)],
      1,
      'Partners',
    );
  // Partners of blood relatives.
  for (const relative of [...result.values()].filter((item) => !item.byMarriage)) {
    for (const partner of graph.partners.get(relative.handle) ?? []) {
      const g = gender(partner);
      const term =
        relative.group === 'Parents'
          ? pick(g, 'Stepmother', 'Stepfather', 'Step-parent')
          : relative.group === 'Uncles and aunts'
            ? `${pick(g, 'Aunt', 'Uncle', 'Uncle or aunt')} by marriage`
            : relative.group === 'Siblings'
              ? pick(g, 'Sister-in-law', 'Brother-in-law', 'Sibling-in-law')
              : relative.group === 'Children'
                ? pick(g, 'Daughter-in-law', 'Son-in-law', 'Child-in-law')
                : `Partner of ${relative.term.toLowerCase()}`;
      marriage(
        partner,
        term,
        relative.side,
        relative.generation,
        `${relative.path}’s partner`,
        [...relative.steps, spouse(partner)],
        relative.distance + 1,
      );
    }
  }
  // The partner's family, and step-children.
  for (const partner of partners) {
    for (const item of bloodRelatives(graph, partner).values()) {
      const g = gender(item.handle);
      const term =
        item.up === 1 && item.down === 0
          ? pick(g, 'Mother-in-law', 'Father-in-law', 'Parent-in-law')
          : item.up === 2 && item.down === 0
            ? pick(g, 'Grandmother-in-law', 'Grandfather-in-law', 'Grandparent-in-law')
            : item.up === 1 && item.down === 1
              ? pick(g, 'Sister-in-law', 'Brother-in-law', 'Sibling-in-law')
              : item.up === 0 && item.down === 1
                ? pick(g, 'Stepdaughter', 'Stepson', 'Stepchild')
                : null;
      if (term)
        marriage(
          item.handle,
          term,
          'own',
          item.up - item.down,
          `Partner’s ${pathWords(graph, item).toLowerCase()}`,
          [spouse(partner), ...pathSteps(graph, item)],
          item.up + item.down + 1,
        );
    }
  }

  return [...result.values()].sort(
    (a, b) =>
      b.generation - a.generation || a.distance - b.distance || a.name.localeCompare(b.name),
  );
}

export type Filters = {
  side: string;
  generation: string;
  group: string;
  term: string;
  gender: string;
  connection: string;
};

export const NO_FILTERS: Filters = {
  side: '',
  generation: '',
  group: '',
  term: '',
  gender: '',
  connection: '',
};

const VALUE: Record<keyof Filters, (relative: Relative) => string> = {
  // "Maternal side" includes relatives who are on both sides.
  side: (relative) => relative.side,
  generation: (relative) => String(relative.generation),
  group: (relative) => relative.group,
  term: (relative) => relative.term,
  gender: (relative) => relative.gender,
  connection: (relative) => (relative.byMarriage ? 'marriage' : 'blood'),
};

function matches(relative: Relative, key: keyof Filters, value: string) {
  if (!value) return true;
  if (key === 'side' && relative.side === 'both') return value !== 'own';
  return VALUE[key](relative) === value;
}

export function filterRelatives(relatives: Relative[], filters: Filters): Relative[] {
  return relatives.filter((relative) =>
    (Object.keys(filters) as Array<keyof Filters>).every((key) =>
      matches(relative, key, filters[key]),
    ),
  );
}

/** The choices still available for one filter given all the others, with how many people each has. */
export function filterOptions(
  relatives: Relative[],
  filters: Filters,
  key: keyof Filters,
): Array<{ value: string; count: number }> {
  const pool = filterRelatives(relatives, { ...filters, [key]: '' });
  const values =
    key === 'side' ? ['paternal', 'maternal', 'both', 'own'] : [...new Set(pool.map(VALUE[key]))];
  if (key === 'generation') values.sort((a, b) => Number(b) - Number(a));
  else if (key === 'group')
    values.sort((a, b) => GROUPS.indexOf(a as Group) - GROUPS.indexOf(b as Group));
  else if (key !== 'side') values.sort();
  return values
    .map((value) => ({ value, count: pool.filter((item) => matches(item, key, value)).length }))
    .filter((option) => option.count > 0);
}
