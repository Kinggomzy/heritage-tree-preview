'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

type Person = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};
type Result = {
  description: string | null;
  firstDistance?: number;
  secondDistance?: number;
  sharedAncestors: string[];
};
function name(person?: Person) {
  return person
    ? [
        person.primary_name?.first_name,
        ...(person.primary_name?.surname_list ?? []).map((item) => item.surname),
      ]
        .filter(Boolean)
        .join(' ') || 'Unnamed person'
    : 'Person unavailable';
}

export function RelationshipExplorer({ treeId }: { treeId: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const calculation = useRef<AbortController | null>(null);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/relationships`;
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const permissionResponse = await fetch(endpoint, { signal: controller.signal });
      const permission = await permissionResponse.json();
      if (!permissionResponse.ok)
        throw new Error(permission.error || 'Unable to open relationships.');
      setAllowed(Boolean(permission.capabilities?.calculate));
      if (!permission.capabilities?.calculate) return;
      const response = await fetch(`/api/trees/${encodeURIComponent(treeId)}/people?view=compact`, {
        signal: controller.signal,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Unable to load people.');
      setPeople(body.people ?? []);
    })()
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to open relationships.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setReady(true);
      });
    return () => {
      controller.abort();
      calculation.current?.abort();
    };
  }, [endpoint, treeId, attempt]);
  const personLink = (handle: string) => (
    <Link href={`${base}/people/${encodeURIComponent(handle)}`}>
      {name(people.find((person) => person.handle === handle))}
    </Link>
  );
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Relationships</span>
      </nav>
      <h1 className="workspace__title">
        Two people.
        <br />
        <em>A shared history.</em>
      </h1>
      <p className="workspace__lede">
        Choose two people to explore their relationship and common ancestors, calculated by Gramps
        from this tree.
      </p>
      {!ready ? (
        <p role="status">Loading family connections…</p>
      ) : !allowed && !error ? (
        <section className="archive-empty" data-glow>
          <h2>Owner or administrator access needed</h2>
          <p>
            Relationship calculations can pass through private people and families. Ask a tree
            administrator to explore this connection.
          </p>
          <Link href={`${base}/chart`}>Open the family chart</Link>
        </section>
      ) : error && !people.length ? (
        <section className="archive-empty" data-glow>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setReady(false);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : people.length < 2 ? (
        <section className="archive-empty" data-glow>
          <h2>Start with two people</h2>
          <p>Add people and family connections before exploring their relationship.</p>
          <Link href={`${base}/people`}>Open people</Link>
        </section>
      ) : (
        <>
          <section className="archive-profile relationship-picker">
            <form
              noValidate
              aria-busy={busy}
              onSubmit={async (event) => {
                event.preventDefault();
                if (busy || !event.currentTarget.reportValidity()) return;
                if (first === second) {
                  setError('Choose two different people.');
                  return;
                }
                calculation.current?.abort();
                const controller = new AbortController();
                calculation.current = controller;
                setBusy(true);
                setResult(null);
                setError('');
                try {
                  const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ first, second }),
                    signal: controller.signal,
                  });
                  const body = await response.json();
                  if (!response.ok)
                    throw new Error(body.error || 'Unable to calculate this relationship.');
                  setResult(body.result);
                } catch (reason) {
                  if (!controller.signal.aborted)
                    setError(
                      reason instanceof Error
                        ? reason.message
                        : 'Unable to calculate this relationship.',
                    );
                } finally {
                  if (!controller.signal.aborted) setBusy(false);
                }
              }}
            >
              <div className="relationship-picker__people">
                {(['first', 'second'] as const).map((position, index) => (
                  <div className="auth-field" key={position}>
                    <label htmlFor={`relationship-${position}`}>
                      {index ? 'Second person' : 'First person'}
                    </label>
                    <select
                      id={`relationship-${position}`}
                      required
                      disabled={busy}
                      value={position === 'first' ? first : second}
                      onChange={(event) => {
                        (position === 'first' ? setFirst : setSecond)(event.target.value);
                        setResult(null);
                        setError('');
                      }}
                    >
                      <option value="">Choose a person</option>
                      {people.map((person) => (
                        <option value={person.handle} key={person.handle}>
                          {name(person)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <button type="submit" disabled={busy}>
                {busy ? 'Finding the connection…' : 'Explore relationship'}
              </button>
            </form>
            {error && <p role="alert">{error}</p>}
          </section>
          {result && (
            <section
              className="archive-profile relationship-result"
              aria-labelledby="relationship-result-title"
            >
              <h2 id="relationship-result-title" role="status">
                {result.description || 'No relationship found within 15 generations'}
              </h2>
              <div className="relationship-pair">
                <article>
                  {personLink(first)}
                  <span>First person</span>
                </article>
                <span className="relationship-pair__connector" aria-hidden="true">
                  ↔
                </span>
                <article>
                  {personLink(second)}
                  <span>Second person</span>
                </article>
              </div>
              {result.sharedAncestors.length > 0 ? (
                <>
                  <h3>Shared ancestors</h3>
                  <p>
                    These people connect the selected branches. Open a profile to explore the
                    recorded family links.
                  </p>
                  <ul className="relationship-ancestors">
                    {result.sharedAncestors.map((handle) => (
                      <li key={handle}>{personLink(handle)}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>
                  No shared ancestor was returned. The relationship may be through a partner, or the
                  connecting records may still need to be added.
                </p>
              )}
              <Link className="archive-action archive-action--outline" href={`${base}/chart`}>
                Explore the family chart
              </Link>
            </section>
          )}
        </>
      )}
    </main>
  );
}
