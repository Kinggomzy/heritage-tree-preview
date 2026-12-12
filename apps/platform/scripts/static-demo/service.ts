/**
 * Answers the profile pages' requests from the saved fictional data. Changes live only in
 * this browser tab and are never sent anywhere.
 */
import { buildGraph, findRelatives, genderOf, personName } from '@/lib/kinship';
import type { Entry, Privacy } from '@/lib/profile/visibility';
import {
  TREES,
  profileEntries,
  profileEvents,
  profilePhotos,
  random,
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

const network = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const address = String(input);
  if (!address.startsWith('/api/')) return network(input, init);
  const like = address.match(/\/media\/([^/]+)\/like$/);
  if (like) {
    if (!liked.delete(like[1])) liked.add(like[1]);
    return reply(likes(like[1]));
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
    const graph = graphs.get(tree.id) ?? buildGraph(tree.people, tree.families);
    graphs.set(tree.id, graph);
    return reply({
      person: { name: personName(member), gender: genderOf(member), private: false },
      entries: entriesOf(member),
      events: profileEvents(member),
      relatives: findRelatives(graph, handle).filter((item) => item.distance <= 2),
      photos: profilePhotos(member).map((photo) => ({ ...photo, ...likes(photo.handle) })),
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
