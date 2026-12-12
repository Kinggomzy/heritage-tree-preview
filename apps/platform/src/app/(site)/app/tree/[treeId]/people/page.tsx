'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

type Person = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};

function personName(person: Person): string {
  const first = person.primary_name?.first_name ?? '';
  const surname = person.primary_name?.surname_list?.[0]?.surname ?? '';
  return `${first} ${surname}`.trim() || 'Unnamed person';
}

export default function PeoplePage() {
  const { treeId } = useParams<{ treeId: string }>();
  return <PeopleCollection key={treeId} treeId={treeId} />;
}
function PeopleCollection({ treeId }: { treeId: string }) {
  const [canEdit, setCanEdit] = useState(false);
  const [isPrivate, setIsPrivate] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [people, setPeople] = useState<Person[]>([]);
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [status, setStatus] = useState('Loading people…');
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(24);
  const searchRef = useRef<HTMLInputElement>(null);
  const firstNameRef = useRef<HTMLInputElement>(null);
  const [invalidName, setInvalidName] = useState(false);
  const matches = people.filter((person) =>
    personName(person).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/people`, { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as {
          people?: Person[];
          error?: string;
          capabilities?: { edit?: boolean };
        };
        if (!response.ok) throw new Error(data.error ?? 'Unable to load people.');
        if (controller.signal.aborted) return;
        setPeople(data.people ?? []);
        setCanEdit(data.capabilities?.edit === true);
        setStatus('');
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadFailed(true);
          setStatus(error instanceof Error ? error.message : 'Unable to load people.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [treeId, attempt]);

  async function addPerson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !canEdit) return;
    if (!firstName.trim() && !surname.trim()) {
      setInvalidName(true);
      firstNameRef.current?.focus();
      return;
    }
    setInvalidName(false);
    setSaving(true);
    setStatus('Adding person…');
    try {
      const response = await fetch(`/api/trees/${encodeURIComponent(treeId)}/people`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          private: isPrivate,
          primary_name: {
            first_name: firstName.trim(),
            surname_list: surname.trim() ? [{ surname: surname.trim() }] : [],
          },
        }),
      });
      const data = (await response.json()) as { person?: Person; error?: string };
      if (!response.ok || !data.person) throw new Error(data.error ?? 'Unable to add this person.');
      setPeople((current) => [...current, data.person as Person]);
      setFirstName('');
      setSurname('');
      setIsPrivate(true);
      setQuery('');
      setLimit(people.length + 1);
      setStatus(`${personName(data.person)} was added.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to add this person.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`/app/tree/${encodeURIComponent(treeId)}/tree`}>Tree workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">People</span>
      </nav>
      <h1 className="workspace__title">
        Names become
        <br />
        <em>family stories.</em>
      </h1>
      <p className="workspace__lede">
        Find a familiar name, explore a life, or add someone to the record.
      </p>
      <div className="archive-record-layout">
        <section className="archive-record-directory" aria-label="People directory">
          <div className="archive-search">
            <label htmlFor="people-search">Find a person</label>
            <div>
              <input
                ref={searchRef}
                id="people-search"
                type="search"
                placeholder="Search names in this list"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLimit(24);
                }}
              />
              {query && (
                <button
                  type="button"
                  className="archive-search__clear"
                  aria-label="Clear people search"
                  onClick={() => {
                    setQuery('');
                    setLimit(24);
                    searchRef.current?.focus();
                  }}
                >
                  ×
                </button>
              )}
            </div>
          </div>
          <p className="archive-result-count" role="status">
            {loading
              ? 'Loading people…'
              : loadFailed
                ? 'People could not be loaded.'
                : `${matches.length} ${matches.length === 1 ? 'person' : 'people'}${query ? ' matching your search' : ' in this tree'}`}
          </p>
          {!loading && !loadFailed && people.length === 0 && (
            <div className="archive-empty" data-glow>
              <Icon name="tree" size={22} />
              <h2>Start with someone you know</h2>
              <p>
                {canEdit
                  ? 'Add a first name or surname. You can fill in the rest as you discover more.'
                  : 'People shared with you will appear here. Ask an editor to add someone.'}
              </p>
              {canEdit && <a href="#first-name">Add the first person</a>}
            </div>
          )}
          {!loading && people.length > 0 && matches.length === 0 && (
            <div className="archive-empty" data-glow>
              <h2>No matching names</h2>
              <p>Try a different spelling or clear your search to see everyone.</p>
            </div>
          )}
          <ul className="archive-person-list">
            {matches.slice(0, limit).map((person) => (
              <li key={person.handle}>
                <Link
                  href={`/app/tree/${encodeURIComponent(treeId)}/people/${encodeURIComponent(person.handle)}`}
                >
                  <span className="archive-person-avatar" aria-hidden="true">
                    {personName(person).charAt(0).toLocaleUpperCase()}
                  </span>
                  <span>
                    <strong>{personName(person)}</strong>
                    <small>View person profile</small>
                  </span>
                  <Icon name="arrow" size={16} />
                </Link>
              </li>
            ))}
          </ul>
          {matches.length > limit && (
            <button type="button" onClick={() => setLimit((value) => value + 24)}>
              Show more people
            </button>
          )}
        </section>
        {canEdit && (
          <aside className="archive-profile archive-person-create">
            <h2>Add a person</h2>
            <p>Start with a name. Every detail can be added to their profile later.</p>
            <form noValidate onSubmit={addPerson}>
              <label htmlFor="first-name">First name</label>
              <input
                ref={firstNameRef}
                id="first-name"
                disabled={saving}
                autoComplete="off"
                aria-invalid={invalidName}
                aria-describedby={invalidName ? 'person-name-error' : undefined}
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
              />
              <label htmlFor="surname">Surname</label>
              <input
                id="surname"
                disabled={saving}
                value={surname}
                onChange={(event) => setSurname(event.target.value)}
              />
              {invalidName && (
                <p id="person-name-error" role="alert">
                  Enter a first name or surname.
                </p>
              )}
              <label className="archive-checkbox" htmlFor="new-person-private">
                <input
                  id="new-person-private"
                  type="checkbox"
                  checked={isPrivate}
                  disabled={saving}
                  onChange={(event) => setIsPrivate(event.target.checked)}
                  aria-describedby="new-person-visibility"
                />
                Private record
              </label>
              <p id="new-person-visibility">
                Recommended for living people and anyone whose status is unknown. Owners,
                administrators, editors and contributors can see private records; viewers cannot.
              </p>
              <button type="submit" disabled={saving || loading}>
                {saving ? 'Adding person…' : 'Add person'}
              </button>
            </form>
          </aside>
        )}
      </div>
      <p className="archive-form-status" role={loadFailed ? 'alert' : 'status'} aria-live="polite">
        {status}
      </p>
      {loadFailed && (
        <button
          type="button"
          onClick={() => {
            setLoadFailed(false);
            setLoading(true);
            setStatus('Loading people…');
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      )}
    </main>
  );
}
