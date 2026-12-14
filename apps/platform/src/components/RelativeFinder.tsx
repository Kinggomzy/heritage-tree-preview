'use client';

import { useMemo, useState } from 'react';
import { LanguagePicker, useKinLanguage } from '@/components/KinLanguage';
import { Pagination, paginate } from '@/components/Pagination';
import {
  NO_FILTERS,
  buildGraph,
  filterOptions,
  filterRelatives,
  findRelatives,
  personName,
} from '@/lib/kinship';
import type { Filters, KinFamily, KinPerson } from '@/lib/kinship';

const PAGE_SIZE = 12;
const SIDE: Record<string, string> = {
  paternal: 'Paternal (father’s side)',
  maternal: 'Maternal (mother’s side)',
  both: 'Both sides',
  own: 'Own family',
};
const GENDER: Record<string, string> = { female: 'Female', male: 'Male', unknown: 'Not recorded' };
const CONNECTION: Record<string, string> = { blood: 'Blood relatives', marriage: 'By marriage' };
const GENERATION: Record<string, string> = {
  '2': 'Grandparents’ generation',
  '1': 'Parents’ generation',
  '0': 'Same generation',
  '-1': 'Children’s generation',
  '-2': 'Grandchildren’s generation',
};

function generationLabel(value: string) {
  const number = Number(value);
  return GENERATION[value] ?? `${Math.abs(number)} generations ${number > 0 ? 'above' : 'below'}`;
}

const FIELDS: Array<[keyof Filters, string, (value: string) => string]> = [
  ['side', 'Side of the family', (value) => SIDE[value]],
  ['generation', 'Generation', generationLabel],
  ['group', 'Kind of relative', (value) => value],
  ['term', 'Exact relationship', (value) => value],
  ['gender', 'Gender', (value) => GENDER[value]],
  ['connection', 'Connection', (value) => CONNECTION[value]],
];

export function RelativeFinder({
  people,
  families,
  focus,
  onFocus,
  profileHref,
}: {
  people: KinPerson[];
  families: KinFamily[];
  focus: string;
  onFocus: (handle: string) => void;
  profileHref?: (handle: string) => string;
}) {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const kin = useKinLanguage();
  const graph = useMemo(() => buildGraph(people, families), [people, families]);
  const relatives = useMemo(() => findRelatives(graph, focus), [graph, focus]);
  const sorted = useMemo(
    () => [...people].sort((a, b) => personName(a).localeCompare(personName(b))),
    [people],
  );
  const matches = filterRelatives(relatives, filters);
  const shown = paginate(matches, page, PAGE_SIZE);
  const change = (next: Filters) => {
    setFilters(next);
    setPage(1);
  };
  const active = Object.values(filters).some(Boolean);

  return (
    <>
      <div className="kin-controls">
        <div className="auth-field kin-controls__person">
          <label htmlFor="kin-focus">Relatives of</label>
          <select
            id="kin-focus"
            value={focus}
            onChange={(event) => {
              change(NO_FILTERS);
              onFocus(event.target.value);
            }}
          >
            {sorted.map((person) => (
              <option value={person.handle} key={person.handle}>
                {personName(person)}
              </option>
            ))}
          </select>
        </div>
        {FIELDS.map(([key, label, text]) => (
          <div className="auth-field" key={key}>
            <label htmlFor={`kin-${key}`}>{label}</label>
            <select
              id={`kin-${key}`}
              value={filters[key]}
              onChange={(event) => change({ ...filters, [key]: event.target.value })}
            >
              <option value="">Any</option>
              {filterOptions(relatives, filters, key).map((option) => (
                <option value={option.value} key={option.value}>
                  {text(option.value)} ({option.count})
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <div className="kin-summary">
        <p className="archive-result-count" role="status">
          {matches.length} {matches.length === 1 ? 'relative' : 'relatives'}
          {active ? ' match these filters' : ' found'}
        </p>
        <LanguagePicker />
        {active && (
          <button
            type="button"
            className="archive-action archive-action--outline"
            onClick={() => change(NO_FILTERS)}
          >
            Clear filters
          </button>
        )}
      </div>
      {!relatives.length ? (
        <p className="workspace__lede">
          No relatives are recorded for this person yet. Add parents, partners or children in family
          records.
        </p>
      ) : (
        <ul className="kin-grid">
          {shown.items.map((relative) => (
            <li key={relative.handle} className={`kin-card kin-card--${relative.gender}`}>
              <span className="monogram" aria-hidden="true">
                {relative.name.charAt(0)}
              </span>
              <strong>
                <bdi>{kin.of(relative)}</bdi>
              </strong>
              {profileHref ? (
                <a href={profileHref(relative.handle)}>{relative.name}</a>
              ) : (
                <span className="kin-card__name">{relative.name}</span>
              )}
              <small>{relative.path}</small>
              <button
                type="button"
                className="archive-action archive-action--outline"
                onClick={() => {
                  change(NO_FILTERS);
                  onFocus(relative.handle);
                }}
                aria-label={`Show relatives of ${relative.name}`}
              >
                Their relatives
              </button>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={shown.page}
        pageCount={shown.pageCount}
        onPage={setPage}
        label="Relative pages"
      />
      <p className="workspace__lede kin-note">
        A brother’s or son’s family counts as paternal, and a sister’s or daughter’s as maternal.
      </p>
    </>
  );
}
