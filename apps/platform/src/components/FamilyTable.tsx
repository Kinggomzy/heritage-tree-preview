'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { LanguagePicker, kinName, useKinLanguage } from '@/components/KinLanguage';
import { Pagination, paginate } from '@/components/Pagination';
import { usePortraits } from '@/components/usePortraits';
import { dateLabel } from '@/lib/gramps/dates';
import type { Language } from '@/lib/kin-terms';
import type { ListRow } from '@/lib/list-view';

const PAGE_SIZE = 25;
const day = (value: number) =>
  value
    ? dateLabel({
        calendar: 0,
        modifier: 0,
        dateval: [value % 100, Math.floor(value / 100) % 100, Math.floor(value / 10_000), false],
      })
    : '';

type Column = Exclude<keyof ListRow, 'handle' | 'steps'>;
const COLUMNS: Array<[Column, string]> = [
  ['name', 'Name'],
  ['relation', 'Relation'],
  ['gender', 'Gender'],
  ['born', 'Born'],
  ['died', 'Died'],
  ['tithi', 'Shradh tithi'],
  ['gotra', 'Gotra'],
  ['hometown', 'Hometown'],
  ['city', 'Current city'],
  ['occupation', 'Occupation'],
];

const cell = (row: ListRow, column: Column, language: Language): string => {
  if (column === 'born') return day(row.born);
  if (column === 'died') return row.died === null ? '' : day(row.died) || 'Date not recorded';
  if (column === 'relation') return row.steps ? kinName(language, row) : row.relation;
  if (column === 'gender') return row.gender === 'unknown' ? '' : row.gender;
  return row[column];
};

export function FamilyTable({ treeId }: { treeId: string }) {
  const [data, setData] = useState<{ focus: string; rows: ListRow[] } | null>(null);
  const [error, setError] = useState('');
  // A new object for each choice, so choosing the same person again retries.
  const [asked, setAsked] = useState({ person: '' });
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ column: Column; down: boolean }>({
    column: 'name',
    down: false,
  });
  const [page, setPage] = useState(1);
  const portraits = usePortraits(treeId);
  const { language } = useKinLanguage();
  const search = useDeferredValue(query);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;

  useEffect(() => {
    const controller = new AbortController();
    const query = asked.person ? `?person=${encodeURIComponent(asked.person)}` : '';
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/list${query}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body) throw new Error(body?.error ?? 'Unable to open the table.');
        if (!controller.signal.aborted) setData(body);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [treeId, asked]);

  // Every cell's words, built once for each load and language, not on each keystroke.
  const table = useMemo(
    () =>
      (data?.rows ?? []).map((row) => {
        const words = Object.fromEntries(
          COLUMNS.map(([column]) => [column, cell(row, column, language)]),
        ) as Record<Column, string>;
        return { row, words, all: Object.values(words).join(' ').toLowerCase() };
      }),
    [data, language],
  );
  const matches = useMemo(() => {
    const order = ({ row, words }: (typeof table)[number]) =>
      sort.column === 'born'
        ? String(row.born || 99999999)
        : sort.column === 'died'
          ? String(row.died || 99999999)
          : words[sort.column] || '\uffff';
    const wanted = search.trim().toLowerCase();
    return table
      .filter((item) => item.all.includes(wanted))
      .sort((a, b) => order(a).localeCompare(order(b)) * (sort.down ? -1 : 1));
  }, [table, search, sort]);
  const people = useMemo(
    () => [...(data?.rows ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [data],
  );
  const pageShown = paginate(matches, page, PAGE_SIZE);
  const chosen = error ? data?.focus : asked.person || data?.focus;

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Table</span>
      </nav>
      <h1 className="workspace__title">
        Everyone, <em>side by side.</em>
      </h1>
      {error && <p role="alert">{error}</p>}
      {!data ? (
        !error && (
          <p className="archive-profile-loading" role="status">
            Gathering the family…
          </p>
        )
      ) : (
        <>
          <div className="kin-controls">
            <label className="auth-field">
              Search any column
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="auth-field">
              Relations seen from
              <select
                value={chosen}
                onChange={(event) => {
                  setError('');
                  setAsked({ person: event.target.value });
                }}
              >
                {people.map((row) => (
                  <option value={row.handle} key={row.handle}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="kin-summary">
            <p className="archive-result-count" role="status">
              {chosen === data.focus
                ? `${matches.length} ${matches.length === 1 ? 'person' : 'people'}`
                : 'Loading relations…'}
            </p>
            <LanguagePicker />
          </div>
          <div className="family-table" tabIndex={0} role="region" aria-label="Family table">
            <table>
              <thead>
                <tr>
                  {COLUMNS.map(([column, label]) => (
                    <th
                      key={column}
                      scope="col"
                      aria-sort={
                        sort.column === column
                          ? sort.down
                            ? 'descending'
                            : 'ascending'
                          : undefined
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSort({ column, down: sort.column === column && !sort.down })
                        }
                      >
                        {label}
                        {sort.column === column && (sort.down ? ' ↓' : ' ↑')}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageShown.items.map(({ row, words }) => (
                  <tr key={row.handle}>
                    <th scope="row">
                      <Link href={`${base}/people/${encodeURIComponent(row.handle)}`}>
                        {portraits[row.handle] ? (
                          <Image
                            src={portraits[row.handle]!}
                            alt=""
                            width={40}
                            height={48}
                            unoptimized
                          />
                        ) : (
                          <span className="monogram" aria-hidden="true">
                            {row.name.charAt(0)}
                          </span>
                        )}
                        {row.name}
                      </Link>
                    </th>
                    {COLUMNS.slice(1).map(([column]) => (
                      <td key={column}>
                        <bdi>{words[column] || '—'}</bdi>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={pageShown.page}
            pageCount={pageShown.pageCount}
            onPage={setPage}
            label="Table pages"
          />
        </>
      )}
    </main>
  );
}
