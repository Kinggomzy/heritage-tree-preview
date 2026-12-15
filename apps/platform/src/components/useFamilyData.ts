'use client';

import { useEffect, useState } from 'react';
import { buildGraph } from '@/lib/kinship';
import type { KinFamily, KinPerson } from '@/lib/kinship';

/** A person with parents and children makes the most informative first view. */
export function bestStart(
  people: KinPerson[],
  families: KinFamily[],
  eligible: (person: KinPerson) => boolean = () => true,
): string {
  const graph = buildGraph(people, families);
  const score = (handle: string) => {
    const parents = graph.parents.get(handle) ?? [];
    const grandparents = parents.flatMap((parent) => graph.parents.get(parent.handle) ?? []);
    return (
      grandparents.length * 3 +
      parents.length * 2 +
      Math.min(graph.children.get(handle)?.length ?? 0, 3) * 2 +
      (graph.partners.get(handle)?.length ? 1 : 0)
    );
  };
  const pool = people.filter(eligible);
  const choices = pool.length ? pool : people;
  return choices.reduce(
    (best, person) => (score(person.handle) > score(best) ? person.handle : best),
    choices[0]?.handle ?? '',
  );
}

/** Loads the people and families of a tree and keeps the chosen person in the address bar. */
export function useFamilyData(treeId: string, initialPerson: string) {
  const [data, setData] = useState<{ people: KinPerson[]; families: KinFamily[] }>({
    people: [],
    families: [],
  });
  const [focus, setFocus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const base = `/api/trees/${encodeURIComponent(treeId)}`;
    void (async () => {
      const responses = await Promise.all(
        [`${base}/people?view=compact`, `${base}/families`].map((url) =>
          fetch(url, { signal: controller.signal }),
        ),
      );
      const [persons, connections] = await Promise.all(
        responses.map((response) => response.json()),
      );
      if (responses.some((response) => !response.ok))
        throw new Error(persons.error ?? connections.error ?? 'Unable to open this tree.');
      if (controller.signal.aborted) return;
      const people: KinPerson[] = persons.people ?? [];
      const families: KinFamily[] = connections.families ?? [];
      setData({ people, families });
      setFocus(
        people.some((person) => person.handle === initialPerson)
          ? initialPerson
          : bestStart(people, families),
      );
    })()
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to open this tree.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [treeId, attempt, initialPerson]);
  function choose(handle: string) {
    setFocus(handle);
    const url = new URL(window.location.href);
    url.searchParams.set('person', handle);
    window.history.replaceState(null, '', url);
  }
  function retry() {
    setError('');
    setLoading(true);
    setAttempt((value) => value + 1);
  }
  return { ...data, focus, choose, error, loading, retry };
}
