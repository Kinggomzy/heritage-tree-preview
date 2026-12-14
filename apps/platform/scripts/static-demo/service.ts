/**
 * Answers the profile pages' requests from the saved fictional data. Changes live only in
 * this browser tab and are never sent anywhere.
 */
import { KINDS, RITES, shradhInfo, todayInIndia, type TithiChoice } from '@/lib/hindu/shradh';
import { dateLabel } from '@/lib/gramps/dates';
import { buildGraph, findRelatives, genderOf, personName } from '@/lib/kinship';
import type { ListRow } from '@/lib/list-view';
import { isoDay, lunarDay, lunarLabel, vikramSamvat } from '@/lib/hindu/calendar';
import type { TimelineItem } from '@/lib/profile/timeline';
import { favourites } from '@/lib/shradh/message';
import type { Entry, Privacy } from '@/lib/profile/visibility';
import {
  TREES,
  deathDay,
  fullName,
  marriageYear,
  profileEntries,
  profileEvents,
  profilePhotos,
  random,
  relations,
  treeOf,
  type Member,
} from './generate';

const edits = new Map<string, { entries: Entry[]; privacy: Privacy }>();
const written = new Map<string, Entry[]>();
const graphs = new Map<string, ReturnType<typeof buildGraph>>();
const liked = new Set<string>();

function entriesOf(member: Member) {
  const changed = edits.get(member.handle);
  if (changed) return changed.entries;
  const saved = written.get(member.handle) ?? profileEntries(member);
  written.set(member.handle, saved);
  return saved;
}

const likes = (handle: string) => ({
  likes: Math.floor(random(`${handle}:likes`)() * 14) + (liked.has(handle) ? 1 : 0),
  liked: liked.has(handle),
});

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

type Tree = (typeof TREES)[number];
const choices = new Map<string, TithiChoice>();
const recorded = new Map<string, TimelineItem[]>();
let recordId = 0;

function graphOf(tree: Tree) {
  const graph =
    graphs.get(tree.id) ??
    buildGraph(
      tree.people.map((member) => ({
        ...member,
        born: member.born * 10_000,
        died: member.died === undefined ? undefined : member.died * 10_000,
      })),
      tree.families,
    );
  graphs.set(tree.id, graph);
  return graph;
}

const hindu = (member: Member) =>
  entriesOf(member).some((entry) => entry.key === 'religion' && entry.value === 'Hinduism');

function riteItem(id: number, date: string, values: Record<string, unknown>): TimelineItem {
  const { year, month, day } = ymd(date);
  const text = (key: string) => String(values[key] ?? '');
  return {
    handle: `record-${id}`,
    type: KINDS[(text('kind') || 'tithi') as keyof typeof KINDS],
    date: dateLabel({ calendar: 0, modifier: 0, dateval: [day, month, year, false] }),
    sort: year * 10_000 + month * 100 + day,
    place: text('place'),
    description: '',
    record: {
      id,
      rites: (values.rites as string[]) ?? [],
      food: text('food'),
      officiant: text('officiant'),
      performedBy: text('performedBy'),
      notes: text('notes'),
    },
  };
}

const ymd = (iso: string) => {
  const [year = 0, month = 0, day = 0] = iso.split('-').map(Number);
  return { year, month, day };
};

/** The last two years' rites, so the history is not empty. */
function ritesOf(member: Member) {
  const saved = recorded.get(member.handle);
  if (saved) return saved;
  const death = deathDay(member);
  const offered = favourites(entriesOf(member)).join('; ');
  const eldest = relations(treeOf(member.handle)!, member.handle).children[0];
  const items =
    death && hindu(member)
      ? [2025, 2026].flatMap((year) => {
          const due = shradhInfo(ymd(death), { year, month: 1, day: 1 }).upcoming.find(
            (item) => item.kind === 'tithi',
          );
          if (!due || due.date > isoDay(todayInIndia())) return [];
          return [
            riteItem(++recordId, due.date, {
              rites: [RITES[0], RITES[1]],
              food: offered,
              performedBy: eldest ? fullName(eldest) : 'The family',
              place: member.home,
            }),
          ];
        })
      : [];
  recorded.set(member.handle, items);
  return items;
}

function shradhOf(member: Member, tree: Tree) {
  const death = deathDay(member);
  if (!death || !hindu(member)) return null;
  const family = findRelatives(graphOf(tree), member.handle)
    .filter((item) => item.distance <= 3 && !tree.byHandle.get(item.handle)!.died)
    .slice(0, 12);
  return {
    ...shradhInfo(ymd(death), todayInIndia(), choices.get(member.handle)),
    favourites: favourites(entriesOf(member)),
    contacts: [],
    remindersOff: false,
    family: family.map(({ handle, name, title }) => ({ handle, name, relation: title })),
    canRecord: true,
    canManage: true,
  };
}

function marriagesOf(member: Member, tree: Tree) {
  return relations(tree, member.handle)
    .spouses.map((spouse) => ({
      partner: { handle: spouse.handle, name: fullName(spouse) },
      sort: marriageYear(tree, member, spouse),
      place: member.home,
      gotra: '',
    }))
    .sort((a, b) => b.sort - a.sort)
    .map((item) => ({ ...item, date: String(item.sort) }));
}

function tableRows(tree: Tree, focus: string): ListRow[] {
  const relatives = new Map(findRelatives(graphOf(tree), focus).map((item) => [item.handle, item]));
  return tree.people.map((member) => {
    const value = (key: string) =>
      entriesOf(member).find((entry) => entry.key === key)?.value ?? '';
    const death = deathDay(member);
    return {
      handle: member.handle,
      name: personName(member),
      gender: genderOf(member),
      relation:
        member.handle === focus ? 'Starting person' : (relatives.get(member.handle)?.title ?? ''),
      steps: relatives.get(member.handle)?.steps,
      born: member.born * 10_000,
      died: death ? Number(death.replaceAll('-', '')) : null,
      tithi: death && hindu(member) ? shradhInfo(ymd(death), todayInIndia()).label : '',
      gotra: value('gotra'),
      hometown: value('hometown'),
      city: value('currentCity'),
      occupation: value('occupation'),
    };
  });
}

const network = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const address = String(input);
  if (!address.startsWith('/api/')) return network(input, init);
  const like = address.match(/\/media\/([^/]+)\/like$/);
  if (like) {
    if (!liked.delete(like[1])) liked.add(like[1]);
    return reply(likes(like[1]));
  }
  const treeRoute = address.match(/^\/api\/trees\/([^/]+)\/(list|shradh|portraits)(\?.*)?$/);
  if (treeRoute) {
    const tree = TREES.find((item) => item.id === treeRoute[1])!;
    if (treeRoute[2] === 'portraits')
      return reply({
        portraits: Object.fromEntries(
          tree.people.map((person) => [person.handle, `${person.handle}-0`]),
        ),
      });
    if (treeRoute[2] === 'list') {
      const wanted = new URLSearchParams(treeRoute[3]).get('person') ?? '';
      const focus = tree.byHandle.has(wanted) ? wanted : tree.people[0]!.handle;
      return reply({ focus, rows: tableRows(tree, focus) });
    }
    if (init?.method === 'PUT') return reply({ saved: true });
    const today = todayInIndia();
    const people = tree.people
      .flatMap((member) => {
        const info = shradhOf(member, tree);
        return info
          ? [
              {
                handle: member.handle,
                name: personName(member),
                death: info.death,
                upcoming: info.upcoming,
                favourites: info.favourites,
              },
            ]
          : [];
      })
      .sort((a, b) => a.upcoming[0]!.daysAway - b.upcoming[0]!.daysAway);
    return reply({
      today: { label: lunarLabel(lunarDay(today)), samvat: vikramSamvat(today) },
      people,
      mine: { reminders: true, whatsapp: '' },
      whatsappReady: false,
    });
  }
  const rite = address.match(/\/people\/([^/]+)\/shradh(\?record=(\d+))?$/);
  if (rite) {
    const tree = treeOf(rite[1]!)!;
    const member = tree.byHandle.get(rite[1]!)!;
    const items = ritesOf(member);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (init?.method === 'DELETE')
      recorded.set(
        member.handle,
        items.filter((item) => item.record!.id !== Number(rite[3])),
      );
    else if (init?.method === 'POST') {
      const item = riteItem(++recordId, body.date, body);
      item.people = (body.people as string[]).map((handle) => ({
        handle,
        name: fullName(tree.byHandle.get(handle)!),
      }));
      recorded.set(member.handle, [...items, item]);
    } else if ('tithi' in body) {
      if (body.tithi === null) choices.delete(member.handle);
      else choices.set(member.handle, { month: body.month, tithi: body.tithi });
    }
    return reply({ saved: true });
  }
  const match = address.match(/\/people\/([^/]+)\/profile$/);
  if (match) {
    const handle = match[1]!;
    const tree = treeOf(handle);
    const member = tree?.byHandle.get(handle);
    if (!tree || !member) return reply({ error: 'This record is unavailable.' }, 404);
    if (init?.method === 'PUT') {
      edits.set(handle, JSON.parse(String(init.body)));
      return reply({ saved: true });
    }
    const relatives = findRelatives(graphOf(tree), handle);
    const known = new Map(relatives.map((item) => [item.handle, item]));
    return reply({
      person: { name: personName(member), gender: genderOf(member), private: false },
      entries: entriesOf(member),
      events: [
        ...profileEvents(member).map((event) => ({
          ...event,
          people: event.people?.map((person) => ({
            ...person,
            relation: known.get(person.handle)?.title,
            steps: known.get(person.handle)?.steps,
          })),
        })),
        ...ritesOf(member),
      ].sort((a, b) => a.sort - b.sort),
      marriages: marriagesOf(member, tree),
      shradh: shradhOf(member, tree),
      relatives: relatives.filter((item) => item.distance <= 2),
      photos: profilePhotos(member).map((photo) => ({
        ...photo,
        ...likes(photo.handle),
        year: null,
        month: null,
        day: null,
        audience: 'tree',
        canManage: false,
      })),
      privacy: edits.get(handle)?.privacy ?? {},
      viewer: { isSelf: false, claimed: false, canEdit: true, canAddPhoto: false, canLink: false },
    });
  }
  const directory = address.match(/\/trees\/([^/]+)\/directory$/);
  if (directory) {
    const tree = TREES.find((item) => item.id === directory[1]);
    return reply({
      people: (tree?.people ?? []).map((member) => ({
        handle: member.handle,
        name: personName(member),
        entries: entriesOf(member),
      })),
    });
  }
  return reply({ error: 'This needs the full platform.' }, 404);
};
