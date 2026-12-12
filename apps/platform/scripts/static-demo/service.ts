/**
 * Answers the profile pages' requests from the saved fictional data. Changes live only in
 * this browser tab and are never sent anywhere.
 */
import { buildGraph, findRelatives, genderOf, personName } from '@/lib/kinship';
import type { Entry, Privacy } from '@/lib/profile/visibility';
import data from './data.json';

type Saved = {
  entries: Entry[];
  events: unknown[];
  photos: Array<{ handle: string; title: string; ofPerson: boolean; byPerson: boolean }>;
  privacy?: Privacy;
};
const profiles = data.profiles as unknown as Record<string, Saved>;
const graph = buildGraph(data.people, data.families);
const liked = new Set<string>();

const likes = (handle: string) => ({ likes: liked.has(handle) ? 1 : 0, liked: liked.has(handle) });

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
    const handle = match[1];
    const person = graph.people.get(handle);
    const saved = profiles[handle];
    if (!person || !saved) return reply({ error: 'This record is unavailable.' }, 404);
    if (init?.method === 'PUT') {
      const change = JSON.parse(String(init.body)) as { entries: Entry[]; privacy: Privacy };
      saved.entries = change.entries;
      saved.privacy = change.privacy;
      return reply({ saved: true });
    }
    return reply({
      person: { name: personName(person), gender: genderOf(person), private: false },
      entries: saved.entries,
      events: saved.events,
      relatives: findRelatives(graph, handle).filter((item) => item.distance <= 2),
      photos: saved.photos.map((photo) => ({ ...photo, ...likes(photo.handle) })),
      privacy: saved.privacy ?? {},
      viewer: { isSelf: false, claimed: false, canEdit: true, canAddPhoto: false, canLink: false },
    });
  }
  if (address.endsWith('/directory'))
    return reply({
      people: Object.entries(profiles).flatMap(([handle, saved]) => {
        const person = graph.people.get(handle);
        return person && saved.entries.length
          ? [{ handle, name: personName(person), entries: saved.entries }]
          : [];
      }),
    });
  return reply({ error: 'This needs the full platform.' }, 404);
};
