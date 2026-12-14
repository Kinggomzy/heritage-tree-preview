/**
 * Builds the preview's fictional families in the browser. The same seed always gives the
 * same people, and a person's profile is only written when someone looks at it.
 */
import { FIELDS, choicesFor, isOffered, type Values } from '@/lib/profile/catalogue';
import type { Entry } from '@/lib/profile/visibility';
import type { KinFamily, KinPerson } from '@/lib/kinship';
import { TRADITIONS, type Tradition } from './traditions';

const NOW = 2026;
const NOT_KEPT = 'Not part of this family’s tradition';

export type Member = KinPerson & {
  born: number;
  died?: number;
  line: number;
  generation: number;
  birthplace: string;
  home: string;
};
export type Tree = {
  id: string;
  name: string;
  tradition: Tradition;
  people: Member[];
  families: KinFamily[];
  byHandle: Map<string, Member>;
};

/** Small seeded generator, so a link to a person keeps working after a reload. */
export function random(seed: string) {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
type Random = ReturnType<typeof random>;
const pick = <T>(next: Random, items: T[]) => items[Math.floor(next() * items.length)]!;
const between = (next: Random, low: number, high: number) =>
  low + Math.floor(next() * (high - low + 1));
const split = (text: string) => text.split('|');

type Couple = { husband: Member; wife: Member; family: KinFamily };

function buildTree(tradition: Tradition, index: number): Tree {
  const next = random(tradition.id);
  const people: Member[] = [];
  const families: KinFamily[] = [];
  const surnames = split(tradition.surnames);
  const places = split(tradition.places);
  const names = { 0: split(tradition.female), 1: split(tradition.male) };
  const ancestors = new Map<string, Set<string>>();

  function person(gender: 0 | 1, born: number, surname: number, generation: number) {
    const age = NOW - born;
    const died = age > 88 || (age > 76 && next() < 0.4);
    const member: Member = {
      handle: `t${index}p${people.length}`,
      gender,
      primary_name: {
        first_name: pick(next, names[gender]),
        surname_list: [{ surname: surnames[surname % surnames.length]! }],
      },
      born,
      died: died ? Math.min(NOW - 1, born + between(next, 56, 90)) : undefined,
      line: surname % surnames.length,
      generation,
      birthplace: pick(next, places),
      home: pick(next, places),
    };
    people.push(member);
    ancestors.set(member.handle, new Set([member.handle]));
    return member;
  }

  function marry(one: Member, other: Member): Couple {
    const [husband, wife] = one.gender === 1 ? [one, other] : [other, one];
    wife.home = husband.home;
    const family: KinFamily = {
      father_handle: husband.handle,
      mother_handle: wife.handle,
      child_ref_list: [],
    };
    families.push(family);
    return { husband, wife, family };
  }

  function child(couple: Couple, born: number, generation: number) {
    const member = person(next() < 0.5 ? 0 : 1, born, couple.husband.line, generation);
    member.home = next() < 0.7 ? couple.husband.home : member.home;
    member.birthplace = couple.husband.home;
    couple.family.child_ref_list!.push({ ref: member.handle });
    ancestors.set(
      member.handle,
      new Set([
        member.handle,
        ...ancestors.get(couple.husband.handle)!,
        ...ancestors.get(couple.wife.handle)!,
      ]),
    );
    return member;
  }

  const related = (one: Member, other: Member) =>
    [...ancestors.get(one.handle)!].some((handle) => ancestors.get(other.handle)!.has(handle));

  // Three founding lines that keep marrying into one another.
  let couples = [0, 1, 2].map((surname) =>
    marry(person(1, 1868 + surname, surname, 0), person(0, 1872 + surname, surname + 3, 0)),
  );

  for (let generation = 1; generation <= 5; generation++) {
    const base = 1868 + generation * 27;
    const born = couples.flatMap((couple) => {
      const count =
        generation === 1 ? 4 : generation === 5 ? between(next, 0, 3) : between(next, 2, 4);
      return Array.from({ length: count }, () =>
        child(
          couple,
          base + between(next, generation === 5 ? 0 : -4, generation === 5 ? 14 : 5),
          generation,
        ),
      );
    });
    if (generation === 5) break;
    const waiting = born.filter(() => next() < 0.88);
    // Shuffled by hand: a random sort comparator gives different families in different browsers.
    for (let last = waiting.length - 1; last > 0; last--) {
      const other = between(next, 0, last);
      [waiting[last], waiting[other]] = [waiting[other]!, waiting[last]!];
    }
    const married = new Set<string>();
    couples = [];
    for (const one of waiting) {
      if (married.has(one.handle)) continue;
      married.add(one.handle);
      const match =
        next() < 0.45
          ? waiting.find(
              (other) =>
                !married.has(other.handle) &&
                other.gender !== one.gender &&
                other.line !== one.line &&
                !related(one, other),
            )
          : undefined;
      if (match) {
        married.add(match.handle);
        couples.push(marry(one, match));
        continue;
      }
      // Married in from outside, sometimes with their own parents and siblings recorded.
      const surname = one.line + 1 + between(next, 0, surnames.length - 2);
      const spouseGender = one.gender === 1 ? 0 : 1;
      const spouse = person(spouseGender, one.born + between(next, -3, 3), surname, generation);
      couples.push(marry(one, spouse));
      if (next() < 0.3) {
        const parents = marry(
          person(1, spouse.born - 29, surname, generation - 1),
          person(0, spouse.born - 25, surname + 1, generation - 1),
        );
        parents.family.child_ref_list!.push({ ref: spouse.handle });
        ancestors.set(
          spouse.handle,
          new Set([spouse.handle, parents.husband.handle, parents.wife.handle]),
        );
        const siblings = between(next, 0, 2);
        for (let count = 0; count < siblings; count++)
          child(parents, spouse.born + between(next, -5, 6), generation);
      }
    }
  }

  return {
    id: `t${index}`,
    name: `${surnames[0]} and allied families`,
    tradition,
    people,
    families,
    byHandle: new Map(people.map((member) => [member.handle, member])),
  };
}

export const TREES: Tree[] = TRADITIONS.map(buildTree);
export const treeOf = (handle: string) => TREES[Number(handle.match(/^t(\d+)p/)?.[1])];

export const fullName = (member: Member) =>
  `${member.primary_name!.first_name} ${member.primary_name!.surname_list![0]!.surname}`;

export function relations(tree: Tree, handle: string) {
  const own = tree.families.filter(
    (family) => family.father_handle === handle || family.mother_handle === handle,
  );
  const spouses = own.flatMap((family) => {
    const other = family.father_handle === handle ? family.mother_handle : family.father_handle;
    return other ? [tree.byHandle.get(other)!] : [];
  });
  const children = own.flatMap((family) =>
    (family.child_ref_list ?? []).map((ref) => tree.byHandle.get(ref.ref!)!),
  );
  const birth = tree.families.find((family) =>
    family.child_ref_list?.some((ref) => ref.ref === handle),
  );
  return {
    spouses,
    children,
    father: birth?.father_handle ? tree.byHandle.get(birth.father_handle) : undefined,
    mother: birth?.mother_handle ? tree.byHandle.get(birth.mother_handle) : undefined,
  };
}

const MONTHS = split('Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec');
const DEGREES = split(
  'B.A. in history|B.Sc. in botany|B.Com.|M.B.B.S.|LL.B.|B.E. in civil engineering|M.A. in literature|Diploma in teaching|B.Arch.|M.Sc. in mathematics',
);
const JOBS = split(
  'Teacher|Doctor|Civil engineer|Accountant|Lawyer|Shopkeeper|Farmer|Nurse|Architect|Librarian|Software engineer|Weaver|Carpenter|Pharmacist|Journalist|Professor',
);
const INTERESTS = split(
  'Classical music and gardening|Cooking and storytelling|Cricket and chess|Reading and long walks|Painting and pottery|Cycling and photography|Poetry and letter writing|Singing and embroidery|Football and woodwork|Astronomy and travel',
);
const HONOURS = split(
  'Village council service award|School merit medal|District teaching honour|Long service recognition from the employer|Community volunteer of the year|State sports participation|First in the family to graduate|Honoured by the temple or congregation committee',
);
const NICKNAMES = split('Chotu|Bittu|Sunny|Tara|Mitu|Bapu|Nana|Gudiya|Pip|Kiki|Lalo|Momo');
const HEIRLOOMS = split(
  'A brass lamp|A hand-stitched quilt|A silver seal|A bound family register|A pocket watch|A carved wooden chest|A pair of bangles|A walking stick|A sewing machine|A set of letters',
);
const RECIPES = split(
  'Festival sweet made with jaggery|Slow-cooked lentils|Flatbread with sesame|Pickled green mango|Honey cake|Fish in coconut gravy|Stuffed vegetables|Rice pudding with cardamom',
);
const SWEETS = split('Kheer|Jalebi|Gulab jamun|Ladoo|Halwa|Rasgulla');
const DRINKS = split('Masala chai|Filter coffee|Buttermilk|Lemon water|Lassi|Tender coconut water');
const FRUITS = split('Mango|Banana|Guava|Pomegranate|Custard apple|Fig');
const GOTRA_NAMES = FIELDS.find((field) => field.key === 'gotraMarried')!.options!;
const STARS = FIELDS.find((field) => field.key === 'janmaNakshatra')!.options!;
const SIGNS = FIELDS.find((field) => field.key === 'rashi')!.options!;

/** Every field the person's religion offers, plus two categories the family added itself. */
export function profileEntries(member: Member): Entry[] {
  const tree = treeOf(member.handle)!;
  const tradition = tree.tradition;
  const next = random(member.handle);
  // Lineage passes down a line, so the choices are seeded by line rather than by person.
  const lineNext = random(`${tradition.id}:${member.line}`);
  const shared = new Map<string, string>(Object.entries(tradition.fixed));
  // Buddhist families here keep none of the caste and clan markers the form also offers them.
  if (tradition.fixed.religion === 'Buddhism')
    for (const key of [
      'gotra',
      'vansh',
      'subCommunity',
      'mul',
      'mukh',
      'kuldevta',
      'kuldevi',
      'gramDevta',
    ])
      shared.set(key, NOT_KEPT);
  for (const [key, items] of Object.entries(tradition.varied ?? {}))
    shared.set(key, pick(lineNext, split(items)));

  const { spouses, father, mother } = relations(tree, member.handle);
  const age = (member.died ?? NOW) - member.born;
  const gone = member.died !== undefined;
  const first = member.primary_name!.first_name!;
  const surname = member.primary_name!.surname_list![0]!.surname!;
  const town = member.home;
  const places = split(tradition.places);
  const job =
    age < 6
      ? 'Young child'
      : age < 22
        ? 'Student'
        : next() < 0.15
          ? tradition.trade
          : pick(next, JOBS);
  const address = `${between(next, 1, 180)} ${pick(next, ['Temple Road', 'Market Street', 'Garden Lane', 'Station Road', 'Lake View', 'Old Quarter'])}, ${town}`;
  const slug = `${first}.${surname}.${member.handle}`.toLowerCase().replace(/[^a-z0-9.]+/g, '');
  const date = (year: number) => `${between(next, 1, 28)} ${pick(next, MONTHS)} ${year}`;

  const general: Record<string, () => string> = {
    nickname: () => pick(next, NICKNAMES),
    religiousName: () => `${first}, the name used at family ceremonies`,
    motherTongue: () => tradition.language,
    fatherTongue: () => tradition.language,
    favouriteFood: () => pick(next, RECIPES),
    favouriteSweet: () => pick(next, SWEETS),
    favouriteDrink: () => pick(next, DRINKS),
    favouriteFruit: () => pick(next, FRUITS),
    remembranceWishes: () => 'Share a meal together and feed someone in need',
    languages: () =>
      `${tradition.language === 'English' ? 'French' : 'English'} and the regional language`,
    nationality: () => `Citizen of ${tradition.country}`,
    bio: () =>
      `${gone ? 'Remembered' : 'Known'} in ${town} as ${age < 18 ? 'a curious child of' : 'a steady member of'} the ${surname} household${father ? `, child of ${fullName(father)}` : ''}${mother ? ` and ${fullName(mother)}` : ''}.`,
    mul: () => `${surname} mool of ${member.birthplace}`,
    mukh: () => `${pick(lineNext, ['Eldest', 'Middle', 'Younger'])} branch of the ${surname} house`,
    familyTitle: () => `${surname} house of ${tree.byHandle.get(`${tree.id}p0`)!.birthplace}`,
    clan: () => `${surname} kin of ${tradition.region}`,
    nasab: () =>
      [first, father?.primary_name?.first_name, `of the ${surname} family`]
        .filter(Boolean)
        .join(member.gender === 0 ? ' bint ' : ' ibn '),
    janmaNakshatra: () => pick(next, STARS),
    rashi: () => pick(next, SIGNS),
    shikha: () => pick(lineNext, ['Dakshina (right)', 'Vama (left)']),
    pada: () => pick(lineNext, ['Dakshina (right)', 'Vama (left)']),
    baptism: () => `${date(member.born)}, ${member.birthplace}`,
    confirmation: () =>
      age < 12 ? 'Not yet confirmed' : `${date(member.born + 12)}, ${member.birthplace}`,
    hebrewName: () =>
      `${first} ${member.gender === 0 ? 'bat' : 'ben'} ${father?.primary_name?.first_name ?? 'Avraham'}`,
    barMitzvah: () =>
      age < 13 ? 'Not yet of age' : `${date(member.born + 13)}, ${member.birthplace}`,
    yahrzeit: () =>
      gone
        ? `${between(next, 1, 29)} ${pick(next, ['Nisan', 'Iyar', 'Sivan', 'Elul', 'Tishrei', 'Shevat', 'Adar'])}`
        : 'Living, so none is observed',
    navjote: () =>
      age < 7 ? 'Not yet performed' : `${date(member.born + 7)}, at the ${town} agiary`,
    refuge: () =>
      `${pick(next, ['Sumana', 'Dhammika', 'Tashi', 'Sherab', 'Metta', 'Karuna'])}, received in childhood`,
    pilgrimage: () =>
      `${pick(next, places)} family pilgrimage, ${Math.max(member.born + 8, between(next, member.born, member.died ?? NOW))}`,
    customs: () =>
      `${tradition.title}: festivals, marriage and remembrance customs as kept by the ${surname} household`,
    hometown: () => town,
    nativeVillage: () => `${split(tradition.places)[member.line % 5]!} ancestral quarter`,
    district: () => `${member.birthplace} district, ${tradition.region}`,
    country: () => tradition.country,
    currentCity: () => (gone ? `Last lived in ${town}` : town),
    migration: () =>
      `The ${surname} line traces itself to ${member.birthplace} and ${member.birthplace === town ? 'has stayed there' : `later settled in ${town}`}.`,
    tirthPurohit: () =>
      `Register kept by the ${surname} family priest at ${split(tradition.places)[0]}`,
    education: () =>
      age < 6
        ? 'Not yet at school'
        : age < 22
          ? `Studying in ${town}`
          : member.born < 1920
            ? `Village schooling in ${member.birthplace}`
            : `${pick(next, DEGREES)}, ${pick(next, places)}`,
    occupation: () => job,
    familyOccupation: () => tradition.trade,
    employer: () =>
      age < 22
        ? 'Not yet employed'
        : `${job} at ${pick(next, ['a family concern', 'the district office', 'a local school', 'a cooperative', 'the town hospital', 'their own practice'])} in ${town}`,
    achievements: () => (age < 10 ? 'Still to come' : pick(next, HONOURS)),
    interests: () => pick(next, INTERESTS),
    email: () => (gone ? 'Not applicable, passed away' : `${slug}@example.com`),
    phone: () =>
      gone
        ? 'Not applicable, passed away'
        : `+00 555 ${String(between(next, 0, 9999999)).padStart(7, '0')}`,
    address: () => (gone ? `Last address: ${address}` : address),
    website: () => (gone ? 'Not applicable, passed away' : `https://example.com/${slug}`),
  };

  const values: Values = {};
  for (const field of FIELDS) {
    if (field.perMarriage || !isOffered(field, values)) continue;
    const choices = choicesFor(field, values);
    values[field.key] =
      shared.get(field.key) ??
      general[field.key]?.() ??
      (choices.length ? pick(lineNext, choices) : NOT_KEPT);
  }

  // A woman who married keeps her birth gotra and takes her husband's.
  const husband = member.gender === 0 ? spouses[0] : undefined;
  if (values.gotraMarried) {
    if (husband)
      values.gotraMarried = pick(random(`${tradition.id}:${husband.line}:gotra`), GOTRA_NAMES);
    else delete values.gotraMarried;
  }

  return [
    ...FIELDS.filter((field) => values[field.key]).map((field) => ({
      key: field.key,
      value: values[field.key]!,
    })),
    { key: 'custom', label: 'Family heirloom', value: pick(lineNext, HEIRLOOMS) },
    { key: 'custom', label: 'Signature dish', value: pick(next, RECIPES) },
    ...(spouses.length
      ? [{ key: 'custom', label: 'Married to', value: spouses.map(fullName).join(', ') }]
      : []),
  ];
}

/** A full death date, so the lunar day can be worked out. */
export function deathDay(member: Member) {
  if (member.died === undefined) return undefined;
  const next = random(`${member.handle}:death`);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${member.died}-${two(between(next, 1, 12))}-${two(between(next, 1, 28))}`;
}

/** Before the couple's first child. */
export function marriageYear(tree: Tree, one: Member, other: Member) {
  const born = relations(tree, one.handle)
    .children.filter((child) => relations(tree, other.handle).children.includes(child))
    .map((child) => child.born - 1);
  return Math.min(Math.max(one.born, other.born) + 24, ...born);
}

export function profileEvents(member: Member) {
  const tree = treeOf(member.handle)!;
  const { spouses, children, father, mother } = relations(tree, member.handle);
  const next = random(`${member.handle}:events`);
  const end = member.died ?? NOW;
  type Event = {
    type: string;
    year: number;
    place: string;
    description: string;
    people?: Member[];
  };
  const events: Event[] = [];
  const add = (type: string, year: number, place: string, description = '', people?: Member[]) => {
    if (year <= end) events.push({ type, year, place, description, people });
  };
  add('Birth', member.born, member.birthplace);
  add(
    'Naming ceremony',
    member.born,
    member.birthplace,
    `Named ${member.primary_name!.first_name}`,
  );
  add('Started school', member.born + 6, member.birthplace);
  add('Finished studies', member.born + 22, pick(next, split(tree.tradition.places)));
  add('Began work', member.born + 23, member.home);
  for (const spouse of spouses)
    add('Marriage', marriageYear(tree, member, spouse), member.home, '', [spouse]);
  for (const child of children) add('Child born', child.born, child.birthplace, '', [child]);
  for (const other of [father, mother, ...spouses])
    if (other?.died && other.died > member.born)
      add('Death in the family', other.died, other.home, '', [other]);
  add('Family home', member.born + 35, member.home, 'Settled with the household');
  if (member.died) add('Death', member.died, member.home);
  return events
    .sort((a, b) => a.year - b.year)
    .map((event, index) => ({
      handle: `${member.handle}e${index}`,
      type: event.type,
      date: String(event.year),
      sort: event.year * 10_000,
      place: event.place,
      description: event.description,
      people: event.people?.map((person) => ({ handle: person.handle, name: fullName(person) })),
    }));
}

export const PHOTO_KINDS = ['Portrait', 'With the family', 'Festival day', 'At home'] as const;

export function profilePhotos(member: Member) {
  const tree = treeOf(member.handle)!;
  const first = member.primary_name!.first_name!;
  const own = PHOTO_KINDS.map((kind, index) => ({
    handle: `${member.handle}-${index}`,
    title: index === 0 ? `Portrait of ${first}` : `${kind}, ${member.home}`,
    ofPerson: true,
    byPerson: false,
  }));
  // Adults have also shared pictures of their relatives.
  const { children, mother } = relations(tree, member.handle);
  const shared = (member.born <= NOW - 18 ? [...children.slice(0, 2), mother] : []).flatMap(
    (relative) =>
      relative
        ? [
            {
              handle: `${relative.handle}-2`,
              title: `${relative.primary_name!.first_name}, added by ${first}`,
              ofPerson: false,
              byPerson: true,
            },
          ]
        : [],
  );
  return [...own, ...shared];
}
