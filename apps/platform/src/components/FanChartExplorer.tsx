'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

type Person = {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};
const personName = (person: Person) =>
  [
    person.primary_name?.first_name,
    ...(person.primary_name?.surname_list ?? []).map((item) => item.surname),
  ]
    .filter(Boolean)
    .join(' ') || 'Unnamed person';

export function FanChartExplorer({ treeId }: { treeId: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [person, setPerson] = useState('');
  const [generations, setGenerations] = useState(5);
  const [chartName, setChartName] = useState('');
  const [ticket, setTicket] = useState('');
  const [pollAttempt, setPollAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [image, setImage] = useState('');
  const [zoom, setZoom] = useState(100);
  const [error, setError] = useState('');
  const urlRef = useRef('');
  const submission = useRef<AbortController | null>(null);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/fan-chart`;
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const permission = await fetch(`/api/trees/${encodeURIComponent(treeId)}/relationships`, {
        signal: controller.signal,
      });
      const access = await permission.json();
      if (!permission.ok) throw new Error(access.error || 'Unable to open the fan chart.');
      setAllowed(Boolean(access.capabilities?.calculate));
      if (!access.capabilities?.calculate) return;
      const response = await fetch(`/api/trees/${encodeURIComponent(treeId)}/people?view=compact`, {
        signal: controller.signal,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Unable to load people.');
      setPeople(body.people ?? []);
    })()
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to open the fan chart.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      submission.current?.abort();
    };
  }, [treeId, loadAttempt]);
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );
  useEffect(() => {
    if (!ticket) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let polls = 0;
    async function poll() {
      try {
        const response = await fetch(`${endpoint}?ticket=${encodeURIComponent(ticket)}`, {
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Unable to check the chart.');
        if (body.status !== 'ready') {
          if (++polls >= 45) {
            setWaiting(true);
            setBusy(false);
            return;
          }
          timer = setTimeout(() => void poll(), 2000);
          return;
        }
        const file = await fetch(
          `${endpoint}?ticket=${encodeURIComponent(body.ticket)}&download=1`,
          { signal: controller.signal },
        );
        if (!file.ok) {
          const failure = await file.json().catch(() => ({}));
          throw new Error(failure.error || 'The chart could not be downloaded.');
        }
        const blob = await file.blob();
        const nextUrl = URL.createObjectURL(blob);
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = nextUrl;
        setImage(nextUrl);
        setBusy(false);
        setWaiting(false);
        setTicket('');
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Unable to load the chart.');
          setBusy(false);
          setWaiting(true);
        }
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [ticket, endpoint, pollAttempt]);
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Fan chart</span>
      </nav>
      <h1 className="workspace__title">
        Generations,
        <br />
        <em>gathered together.</em>
      </h1>
      <p className="workspace__lede">
        Create an ancestor fan chart with the Gramps report engine. Choose a person, then open or
        download their chart.
      </p>
      {loading ? (
        <p role="status">Preparing the chart workspace…</p>
      ) : !allowed && !error ? (
        <section className="archive-empty" data-glow>
          <h2>Owner or administrator access needed</h2>
          <p>
            Fan reports can include private family connections. Ask a tree administrator to generate
            this view.
          </p>
          <Link href={`${base}/chart`}>Open the family chart</Link>
        </section>
      ) : !people.length ? (
        <section className="archive-empty" data-glow>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setLoading(true);
                  setLoadAttempt((value) => value + 1);
                }}
              >
                Try again
              </button>
            </>
          ) : (
            <>
              <h2>Add a person to begin</h2>
              <p>Fan charts grow from the people and family links in your tree.</p>
              <Link href={`${base}/people`}>Open people</Link>
            </>
          )}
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
                submission.current?.abort();
                const controller = new AbortController();
                submission.current = controller;
                setBusy(true);
                setError('');
                setWaiting(false);
                setTicket('');
                setImage('');
                setChartName(personName(people.find((item) => item.handle === person)!));
                if (urlRef.current) {
                  URL.revokeObjectURL(urlRef.current);
                  urlRef.current = '';
                }
                try {
                  const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ person, generations }),
                    signal: controller.signal,
                  });
                  const body = await response.json();
                  if (!response.ok || !body.ticket)
                    throw new Error(body.error || 'The chart could not be started.');
                  setTicket(body.ticket);
                } catch (reason) {
                  if (!controller.signal.aborted) {
                    setError(
                      reason instanceof Error ? reason.message : 'Unable to start the chart.',
                    );
                    setBusy(false);
                  }
                }
              }}
            >
              <div className="relationship-picker__people">
                <div className="auth-field">
                  <label htmlFor="fan-person">Starting person</label>
                  <select
                    id="fan-person"
                    required
                    value={person}
                    disabled={busy || waiting}
                    onChange={(event) => setPerson(event.target.value)}
                  >
                    <option value="">Choose a person</option>
                    {people.map((item) => (
                      <option key={item.handle} value={item.handle}>
                        {personName(item)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="auth-field">
                  <label htmlFor="fan-generations">Generations</label>
                  <select
                    id="fan-generations"
                    value={generations}
                    disabled={busy || waiting}
                    onChange={(event) => setGenerations(Number(event.target.value))}
                  >
                    {[2, 3, 4, 5, 6].map((value) => (
                      <option key={value} value={value}>
                        {value} generations
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" disabled={busy || waiting}>
                {busy ? 'Preparing your fan chart…' : 'Generate fan chart'}
              </button>
            </form>
            {busy && (
              <p role="status">
                Gramps is preparing your chart. Larger family branches may take a little longer.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            {waiting && (
              <div className="archive-inline-actions">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setWaiting(false);
                    setBusy(true);
                    setPollAttempt((value) => value + 1);
                  }}
                >
                  Check again
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTicket('');
                    setWaiting(false);
                    setError('');
                  }}
                >
                  Start another chart
                </button>
                <p>The current server job may continue after you leave this view.</p>
              </div>
            )}
          </section>
          {image && (
            <section className="fan-result" aria-labelledby="fan-result-title">
              <div className="archive-section-heading">
                <h2 id="fan-result-title">Ancestors of {chartName}</h2>
                <a
                  className="archive-action archive-action--outline"
                  href={image}
                  download="family-fan-chart.svg"
                >
                  Download SVG ↓
                </a>
              </div>
              <div className="lineage-zoom" role="group" aria-label="Fan chart size">
                <button
                  type="button"
                  disabled={zoom <= 60}
                  aria-label="Make fan chart smaller"
                  onClick={() => setZoom((value) => value - 20)}
                >
                  −
                </button>
                <output aria-live="polite">{zoom}%</output>
                <button
                  type="button"
                  disabled={zoom >= 200}
                  aria-label="Make fan chart larger"
                  onClick={() => setZoom((value) => value + 20)}
                >
                  +
                </button>
              </div>
              <div
                className="lineage-canvas fan-canvas"
                role="region"
                aria-label="Scrollable ancestor fan chart"
                tabIndex={0}
              >
                {/* SVG is an image, never inserted as executable markup. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image}
                  alt={`Ancestor fan chart for ${chartName}. Use the family chart for linked text profiles.`}
                  style={{ width: `${zoom}%`, maxWidth: 'none' }}
                />
              </div>
              <p className="workspace__lede">
                For a linked text view of people and generations,{' '}
                <Link href={`${base}/chart`}>open the family chart</Link>.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
