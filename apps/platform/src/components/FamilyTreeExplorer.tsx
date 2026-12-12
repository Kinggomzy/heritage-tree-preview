'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/icons';
type Person = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};
type Family = {
  father_handle?: string;
  mother_handle?: string;
  child_ref_list?: Array<{ ref?: string }>;
};
type Node = { person: Person; relatives: Node[] };
function personName(person: Person) {
  return (
    [
      person.primary_name?.first_name,
      ...(person.primary_name?.surname_list ?? []).map((item) => item.surname),
    ]
      .filter(Boolean)
      .join(' ') || 'Unnamed person'
  );
}

export function FamilyTreeExplorer({
  treeId,
  initialPerson = '',
}: {
  treeId: string;
  initialPerson?: string;
}) {
  const [people, setPeople] = useState<Person[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);
  const [focus, setFocus] = useState('');
  const [mode, setMode] = useState<'ancestors' | 'descendants'>('ancestors');
  const [zoom, setZoom] = useState(100);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [canEdit, setCanEdit] = useState(false);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const responses = await Promise.all([
        fetch(`/api/trees/${encodeURIComponent(treeId)}/people`, { signal: controller.signal }),
        fetch(`/api/trees/${encodeURIComponent(treeId)}/families`, { signal: controller.signal }),
      ]);
      const [persons, connections] = await Promise.all(
        responses.map((response) => response.json()),
      );
      if (!responses[0].ok || !responses[1].ok)
        throw new Error(persons.error ?? connections.error ?? 'Unable to open the family chart.');
      if (controller.signal.aborted) return;
      setPeople(persons.people ?? []);
      setFamilies(connections.families ?? []);
      setCanEdit(connections.capabilities?.edit === true);
      setFocus(
        persons.people?.some((person: Person) => person.handle === initialPerson)
          ? initialPerson
          : (persons.people?.[0]?.handle ?? ''),
      );
    })()
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to open the family chart.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [treeId, attempt, initialPerson]);
  useEffect(() => {
    const restore = () => {
      const person = new URLSearchParams(window.location.search).get('person');
      setFocus(people.some((item) => item.handle === person) ? person! : (people[0]?.handle ?? ''));
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [people]);
  function exploreFrom(handle: string) {
    setFocus(handle);
    const url = new URL(window.location.href);
    url.searchParams.set('person', handle);
    window.history.pushState(null, '', url);
  }
  const graph = useMemo(() => {
    const byHandle = new Map(people.map((person) => [person.handle, person]));
    let count = 0;
    function build(handle: string, depth: number, path: Set<string>): Node | null {
      const person = byHandle.get(handle);
      if (!person || path.has(handle) || count >= 80) return null;
      count++;
      const nextPath = new Set(path);
      nextPath.add(handle);
      const related =
        depth >= 3
          ? []
          : mode === 'ancestors'
            ? families
                .filter((family) => family.child_ref_list?.some((child) => child.ref === handle))
                .flatMap((family) => [family.father_handle, family.mother_handle])
            : families
                .filter(
                  (family) => family.father_handle === handle || family.mother_handle === handle,
                )
                .flatMap((family) => (family.child_ref_list ?? []).map((child) => child.ref));
      return {
        person,
        relatives: [...new Set(related.filter((ref): ref is string => Boolean(ref)))]
          .map((ref) => build(ref, depth + 1, nextPath))
          .filter((node): node is Node => node !== null),
      };
    }
    const root = build(focus, 0, new Set());
    return { root, count };
  }, [people, families, focus, mode]);
  function branch(node: Node, depth: number) {
    const name = personName(node.person);
    return (
      <li key={node.person.handle}>
        <article className={`lineage-person${depth === 0 ? ' lineage-person--focus' : ''}`}>
          <span className="lineage-person__avatar" aria-hidden="true">
            {name.charAt(0).toUpperCase()}
          </span>
          <div>
            <Link href={`${base}/people/${encodeURIComponent(node.person.handle)}`}>{name}</Link>
            <span>
              {depth === 0
                ? 'Starting person'
                : mode === 'ancestors'
                  ? `Ancestor · generation ${depth}`
                  : `Descendant · generation ${depth}`}
            </span>
          </div>
          {depth > 0 && (
            <button
              type="button"
              aria-label={`Explore family from ${name}`}
              onClick={() => exploreFrom(node.person.handle)}
            >
              Explore from here
            </button>
          )}
        </article>
        {node.relatives.length > 0 && (
          <ul>{node.relatives.map((relative) => branch(relative, depth + 1))}</ul>
        )}
      </li>
    );
  }
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Family chart</span>
      </nav>
      <h1 className="workspace__title">
        See how your
        <br />
        <em>stories connect.</em>
      </h1>
      <p className="workspace__lede">
        Start with a person and follow their ancestors or descendants. Open any name to view their
        profile.
      </p>
      {loading ? (
        <p className="archive-profile-loading" role="status">
          Building the family view…
        </p>
      ) : error ? (
        <section className="archive-empty" data-glow>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setLoading(true);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : !people.length ? (
        <section className="archive-empty" data-glow>
          <Icon name="tree" size={22} />
          <h2>Start with one person</h2>
          <p>Your chart grows from the people and family connections you record.</p>
          <Link href={`${base}/people`}>Add the first person</Link>
        </section>
      ) : (
        <>
          <div className="lineage-controls">
            <div className="auth-field">
              <label htmlFor="lineage-focus">Starting person</label>
              <select
                id="lineage-focus"
                value={focus}
                onChange={(event) => exploreFrom(event.target.value)}
              >
                {people.map((person) => (
                  <option value={person.handle} key={person.handle}>
                    {personName(person)}
                  </option>
                ))}
              </select>
            </div>
            <div className="lineage-mode" role="group" aria-label="Chart direction">
              <button
                type="button"
                aria-pressed={mode === 'ancestors'}
                onClick={() => setMode('ancestors')}
              >
                Ancestors
              </button>
              <button
                type="button"
                aria-pressed={mode === 'descendants'}
                onClick={() => setMode('descendants')}
              >
                Descendants
              </button>
            </div>
            <div className="lineage-zoom" role="group" aria-label="Chart size">
              <button
                type="button"
                aria-label="Make chart smaller"
                disabled={zoom <= 80}
                onClick={() => setZoom((value) => value - 10)}
              >
                −
              </button>
              <output aria-live="polite">{zoom}%</output>
              <button
                type="button"
                aria-label="Make chart larger"
                disabled={zoom >= 140}
                onClick={() => setZoom((value) => value + 10)}
              >
                +
              </button>
            </div>
          </div>
          {canEdit && graph.root && (
            <section
              className="archive-profile archive-tool-section"
              aria-label="Family connections for the starting person"
            >
              <h2>Grow {personName(graph.root.person)}’s family</h2>
              <p>Choose an existing family or create one using people in this tree.</p>
              <nav className="archive-inline-actions" aria-label="Add family connections">
                {(['parent', 'spouse', 'child'] as const).map((connection) => (
                  <Link
                    className="archive-action archive-action--outline"
                    key={connection}
                    href={`${base}/families?person=${encodeURIComponent(focus)}&connection=${connection}#family-connection`}
                  >
                    Add {connection}
                  </Link>
                ))}
              </nav>
            </section>
          )}
          <p className="archive-result-count" role="status">
            {graph.count} visible records · Up to four generations and 80 records. Explore from
            another person to continue.
          </p>
          <div
            className="lineage-canvas"
            tabIndex={0}
            role="region"
            aria-label="Scrollable family chart"
          >
            <ul className="lineage-tree" style={{ fontSize: `${zoom}%` }}>
              {graph.root && branch(graph.root, 0)}
            </ul>
          </div>
          <p className="workspace__lede">
            Only records available to you appear here. Missing connections can be added in{' '}
            <Link href={`${base}/families`}>family records</Link>.
          </p>
        </>
      )}
    </main>
  );
}
