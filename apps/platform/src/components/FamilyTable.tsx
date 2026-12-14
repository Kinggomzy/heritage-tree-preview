'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LanguagePicker, useKinLanguage } from '@/components/KinLanguage';
import { Pagination, paginate } from '@/components/Pagination';
import { usePortraits } from '@/components/usePortraits';
import { dateLabel } from '@/lib/gramps/dates';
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

type Column = 'name' | 'relation' | 'gender' | 'born' | 'died' | 'tithi' | 'gotra' | 'hometown';
const COLUMNS: Array<[Column | 'city' | 'occupation', string]> = [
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

export function FamilyTable({ treeId }: { treeId: string }) {
  const [data, setData] = useState<{ focus: string; rows: ListRow[] } | null>(null);
  const [error, setError] = useState('');
  const [person, setPerson] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ column: (typeof COLUMNS)[number][0]; down: boolean }>({
    column: 'name',
    down: false,
  });
  const [page, setPage] = useState(1);
  const portraits = usePortraits(treeId);
  const kin = useKinLanguage();
  const base = `/app/tree/${encodeURIComponent(treeId)}`;

  useEffect(() => {
    const controller = new AbortController();
    const query = person ? `?person=${encodeURIComponent(person)}` : '';
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/list${query}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'Unable to open the table.');
        if (!controller.signal.aborted) setData(body);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [treeId, person]);

  const shown = (row: ListRow, column: (typeof COLUMNS)[number][0]) => {
    if (column === 'born') return day(row.born);
    if (column === 'died') return row.died === null ? '' : day(row.died) || 'Date not recorded';
    if (column === 'relation') return row.steps ? kin.of(row) : row.relation;
    if (column === 'gender') return row.gender === 'unknown' ? '' : row.gender;
    return row[column];
  };
  const order = (row: ListRow) =>
    sort.column === 'born'
      ? String(row.born || 99999999)
      : sort.column === 'died'
        ? String(row.died || 99999999)
        : shown(row, sort.column) || '\uffff';
  const matches = (data?.rows ?? [])
    .filter((row) =>
      COLUMNS.map(([column]) => shown(row, column))
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => order(a).localeCompare(order(b)) * (sort.down ? -1 : 1));
  const pageShown = paginate(matches, page, PAGE_SIZE);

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
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p className="archive-profile-loading" role="status">
          Gathering the family…
        </p>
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
              <select value={data.focus} onChange={(event) => setPerson(event.target.value)}>
                {[...data.rows]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((row) => (
                    <option value={row.handle} key={row.handle}>
                      {row.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <div className="kin-summary">
            <p className="archive-result-count" role="status">
              {matches.length} {matches.length === 1 ? 'person' : 'people'}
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
                {pageShown.items.map((row) => (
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
                      <td key={column}>{shown(row, column) || '—'}</td>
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
