'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Pagination, paginate } from '@/components/Pagination';
import { FIELDS } from '@/lib/profile/catalogue';
import type { Entry } from '@/lib/profile/visibility';

type Person = { handle: string; name: string; entries: Entry[] };
type Chosen = Record<string, string>;

/** Free-text fields would give one choice per person, so they are not offered as filters. */
const NOT_FILTERS = [
  'bio',
  'migration',
  'customs',
  'achievements',
  'address',
  'email',
  'phone',
  'website',
  'nasab',
];

/** Shown at once; the rest wait behind "More filters" so the page stays usable. */
const MAIN_FILTERS = [
  'religion',
  'denomination',
  'school',
  'varna',
  'community',
  'subCommunity',
  'gotra',
  'hometown',
];

const idOf = (entry: Entry) => (entry.key === 'custom' ? `custom:${entry.label}` : entry.key);
const matches = (person: Person, chosen: Chosen, skip = '') =>
  Object.entries(chosen).every(
    ([id, value]) =>
      !value ||
      id === skip ||
      person.entries.some((entry) => idOf(entry) === id && entry.value === value),
  );

export function LineageDirectory({ treeId }: { treeId: string }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<Chosen>({});
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/directory`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Unable to open the directory.');
        if (!controller.signal.aborted) setPeople(data.people);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [treeId]);

  const everyone = people ?? [];
  const custom = [
    ...new Set(
      everyone.flatMap((person) =>
        person.entries.filter((entry) => entry.key === 'custom').map(idOf),
      ),
    ),
  ];
  // Catalogue order keeps the hierarchy: religion, branch, community, then lineage.
  const filters = [
    ...FIELDS.filter((field) => !NOT_FILTERS.includes(field.key))
      // Faith and lineage lead; personal details such as mother tongue come last.
      .sort((a, b) => Number(a.section === 'about') - Number(b.section === 'about'))
      .map((field) => ({ id: field.key, label: field.label })),
    ...custom.map((id) => ({ id, label: id.slice('custom:'.length) })),
  ].flatMap((filter) => {
    const counts = new Map<string, number>();
    for (const person of everyone.filter((item) => matches(item, chosen, filter.id)))
      for (const value of new Set(
        person.entries.filter((entry) => idOf(entry) === filter.id).map((entry) => entry.value),
      ))
        counts.set(value, (counts.get(value) ?? 0) + 1);
    return counts.size ? [{ ...filter, options: [...counts].sort() }] : [];
  });
  const found = everyone
    .filter((person) => matches(person, chosen))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = paginate(found, page, 24);
  const choose = (id: string, value: string) => {
    setChosen({ ...chosen, [id]: value });
    setPage(1);
  };

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Lineage directory</span>
      </nav>
      <h1 className="workspace__title">
        Find by <em>lineage.</em>
      </h1>
      {!people ? (
        <p role={error ? 'alert' : 'status'}>{error || 'Gathering family details…'}</p>
      ) : !people.length ? (
        <section className="archive-empty" data-glow>
          <h2>No family details yet</h2>
          <p>Open a person’s profile and add faith, lineage or hometown details.</p>
          <Link href={`${base}/people`}>Open people</Link>
        </section>
      ) : (
        <>
          <div className="kin-controls">
            {(more
              ? filters
              : filters.filter((filter) => MAIN_FILTERS.includes(filter.id) || chosen[filter.id])
            ).map((filter) => (
              <div className="auth-field" key={filter.id}>
                <label htmlFor={`lineage-${filter.id}`}>{filter.label}</label>
                <select
                  id={`lineage-${filter.id}`}
                  value={chosen[filter.id] ?? ''}
                  onChange={(event) => choose(filter.id, event.target.value)}
                >
                  <option value="">Any</option>
                  {filter.options.map(([value, count]) => (
                    <option value={value} key={value}>
                      {value} ({count})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="archive-action archive-action--outline"
            aria-expanded={more}
            onClick={() => setMore(!more)}
          >
            {more ? 'Fewer filters' : 'More filters'}
          </button>
          <div className="kin-summary">
            <p className="archive-result-count" role="status">
              {found.length} {found.length === 1 ? 'person' : 'people'}
            </p>
            {Object.values(chosen).some(Boolean) && (
              <button
                type="button"
                className="archive-action archive-action--outline"
                onClick={() => {
                  setChosen({});
                  setPage(1);
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <ul className="kin-grid">
            {shown.items.map((person) => (
              <li className="kin-card" key={person.handle}>
                <span className="monogram" aria-hidden="true">
                  {person.name.charAt(0)}
                </span>
                <Link href={`${base}/people/${encodeURIComponent(person.handle)}`}>
                  {person.name}
                </Link>
                <small>
                  {['community', 'gotra', 'hometown']
                    .map((key) => person.entries.find((entry) => entry.key === key)?.value)
                    .filter(Boolean)
                    .join(', ')}
                </small>
              </li>
            ))}
          </ul>
          <Pagination
            page={shown.page}
            pageCount={shown.pageCount}
            onPage={setPage}
            label="Directory pages"
          />
        </>
      )}
    </main>
  );
}
