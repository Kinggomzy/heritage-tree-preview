'use client';

import { useMemo, useState } from 'react';
import { Pagination, paginate } from '@/components/Pagination';
import { likelyFinder } from '@/lib/merge/plan';
import type { MergePreview, Summary } from '@/lib/merge/types';

export const who = (item: Summary) => `${item.name}${item.year ? ` (born ${item.year})` : ''}`;

/**
 * Who in the incoming list is already in the tree. Each row offers only likely people and the
 * search results: a full list in every row would grow with the product of both trees.
 */
export function MergeMatches({
  preview,
  links,
  onLinks,
}: {
  preview: MergePreview;
  links: Record<string, string>;
  onLinks: (links: Record<string, string>) => void;
}) {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const byHandle = useMemo(
    () => new Map(preview.existing.map((person) => [person.handle, person])),
    [preview],
  );
  const likely = useMemo(() => likelyFinder(preview.existing), [preview]);
  const wanted = query.trim().toLowerCase();
  const found = wanted
    ? preview.existing.filter((person) => person.name.toLowerCase().includes(wanted)).slice(0, 20)
    : [];
  const taken = new Set(Object.values(links).filter(Boolean));
  const shown = paginate(preview.people, page, 25);

  return (
    <>
      <label className="auth-field">
        Not offered below? Find someone in your tree
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <ul className="merge-matches">
        {shown.items.map((person) => {
          const chosen = links[person.handle] ?? '';
          const options = new Map(
            [byHandle.get(chosen), ...found, ...likely(person)].flatMap((other) =>
              other ? [[other.handle, other] as const] : [],
            ),
          );
          return (
            <li key={person.handle}>
              <span>{who(person)}</span>
              <select
                aria-label={`Same person as ${person.name}`}
                value={chosen}
                onChange={(event) => onLinks({ ...links, [person.handle]: event.target.value })}
              >
                <option value="">Add as new</option>
                {[...options.values()].map((other) => (
                  <option
                    value={other.handle}
                    key={other.handle}
                    disabled={other.handle !== chosen && taken.has(other.handle)}
                  >
                    Same as {who(other)}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
      <Pagination
        page={shown.page}
        pageCount={shown.pageCount}
        onPage={setPage}
        label="Incoming people pages"
      />
    </>
  );
}
