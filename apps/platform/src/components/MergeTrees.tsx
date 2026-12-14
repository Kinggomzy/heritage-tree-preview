'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SCOPES } from '@/lib/merge/plan';

type Summary = { handle: string; name: string; year: number };
type Data = {
  requests: Array<{
    id: number;
    giving: boolean;
    status: string;
    scope: keyof typeof SCOPES;
    result: { people?: number; linked?: number; conflicts?: string[]; failed?: boolean } | null;
    expiresAt: string;
  }>;
  people: Array<{ handle: string; name: string }>;
};
type Preview = {
  id: number;
  from: string;
  people: Summary[];
  existing: Summary[];
  matches: Array<{ source: string; target: string }>;
};
type Review = { into: string; people: number; matches: Array<{ from: Summary; to: Summary }> };

const who = (item: Summary) => `${item.name}${item.year ? ` (born ${item.year})` : ''}`;

export function MergeTrees({ treeId }: { treeId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [scope, setScope] = useState<keyof typeof SCOPES>('descendants');
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [review, setReview] = useState<(Review & { id: number }) | null>(null);
  const api = `/api/trees/${encodeURIComponent(treeId)}/merge`;

  useEffect(() => {
    const controller = new AbortController();
    void fetch(api, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'Unable to open merging.');
        if (!controller.signal.aborted) setData(body);
      })
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setError(reason.message);
      });
    return () => controller.abort();
  }, [api, version]);

  async function post<T>(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(api, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'That did not work. Please try again.');
      setVersion((value) => value + 1);
      return result as T;
    } catch (reason) {
      setError((reason as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`/app/tree/${encodeURIComponent(treeId)}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Merge trees</span>
      </nav>
      <h1 className="workspace__title">
        Join two <em>family trees.</em>
      </h1>
      <p className="workspace__lede">
        One administrator shares a code, the other checks who is the same person, and the first
        approves. A backup is taken before anything is copied. Photos and documents are not copied.
      </p>
      {error && <p role="alert">{error}</p>}
      {!data ? (
        <p role="status">{error ? '' : 'Loading…'}</p>
      ) : (
        <div className="merge-columns">
          <section className="profile-card">
            <h2>Give people from this tree</h2>
            <form
              className="profile-fields"
              onSubmit={(event) => {
                event.preventDefault();
                const form = Object.fromEntries(new FormData(event.currentTarget));
                void post<{ code: string }>({
                  action: 'offer',
                  ...form,
                  includePrivate: form.includePrivate === 'on',
                }).then((result) => result && setCode(result.code));
              }}
            >
              <label className="auth-field">
                What to share
                <select
                  name="scope"
                  value={scope}
                  onChange={(event) => setScope(event.target.value as keyof typeof SCOPES)}
                >
                  {Object.entries(SCOPES).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {scope !== 'all' && (
                <>
                  <label className="auth-field">
                    Starting from
                    <select name="person" required>
                      {data.people.map((person) => (
                        <option value={person.handle} key={person.handle}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="auth-field">
                    Generations
                    <input name="depth" type="number" min={1} max={20} defaultValue={5} />
                  </label>
                </>
              )}
              <label className="merge-check">
                <input type="checkbox" name="includePrivate" /> Include records marked private
              </label>
              <button type="submit" className="archive-action" disabled={busy}>
                Create code
              </button>
            </form>
            {code && (
              <p role="status">
                Send this code to the other tree’s administrator. It works for 7 days and is shown
                only once: <strong className="merge-code">{code}</strong>
              </p>
            )}
          </section>
          <section className="profile-card">
            <h2>Receive people into this tree</h2>
            <form
              className="profile-fields"
              onSubmit={(event) => {
                event.preventDefault();
                const entered = new FormData(event.currentTarget).get('code');
                void post<Preview>({ action: 'accept', code: entered }).then((result) => {
                  if (!result) return;
                  setPreview(result);
                  setLinks(
                    Object.fromEntries(result.matches.map((item) => [item.source, item.target])),
                  );
                });
              }}
            >
              <label className="auth-field">
                Code you were given
                <input name="code" required autoComplete="off" />
              </label>
              <button type="submit" className="archive-action" disabled={busy}>
                Check what will be added
              </button>
            </form>
          </section>
          {preview && (
            <section className="profile-card merge-wide">
              <h2>
                {preview.people.length} people from {preview.from}
              </h2>
              <p className="profile-hint">
                Choose who is already in your tree. Everyone else is added as a new person.
              </p>
              <ul className="merge-matches">
                {preview.people.map((person) => (
                  <li key={person.handle}>
                    <span>{who(person)}</span>
                    <select
                      aria-label={`Same person as ${person.name}`}
                      value={links[person.handle] ?? ''}
                      onChange={(event) =>
                        setLinks({ ...links, [person.handle]: event.target.value })
                      }
                    >
                      <option value="">Add as new</option>
                      {preview.existing.map((other) => (
                        <option value={other.handle} key={other.handle}>
                          Same as {who(other)}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="archive-action"
                disabled={busy}
                onClick={() =>
                  void post({
                    action: 'ask',
                    id: preview.id,
                    matches: Object.entries(links).map(([source, target]) => ({ source, target })),
                  }).then((result) => result && setPreview(null))
                }
              >
                Ask for approval
              </button>
            </section>
          )}
          {review && (
            <section className="profile-card merge-wide">
              <h2>
                Give {review.people} people to {review.into}
              </h2>
              <p className="profile-hint">
                Check that each pair really is the same person before approving.
              </p>
              <ul className="merge-matches">
                {review.matches.map((match) => (
                  <li key={match.from.handle}>
                    <span>{who(match.from)}</span>
                    <span>same as {who(match.to)}</span>
                  </li>
                ))}
              </ul>
              {!review.matches.length && <p>No one was matched; everyone will be added as new.</p>}
              <button
                type="button"
                className="archive-action"
                disabled={busy}
                onClick={() =>
                  void post({ action: 'approve', id: review.id }).then(
                    (result) => result && setReview(null),
                  )
                }
              >
                Approve
              </button>
            </section>
          )}
          <section className="profile-card merge-wide">
            <h2>Requests</h2>
            {!data.requests.length && <p>None yet.</p>}
            <ul className="merge-matches">
              {data.requests.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.giving ? 'Giving' : 'Receiving'}: {SCOPES[item.scope]} · {item.status}
                    {item.result?.people !== undefined &&
                      ` · ${item.result.people} added, ${item.result.linked} linked`}
                    {item.result?.conflicts?.length
                      ? ` · check parents of ${item.result.conflicts.join(', ')}`
                      : ''}
                    {item.result?.failed && ' · stopped part way; restore the latest backup'}
                  </span>
                  <span className="archive-inline-actions">
                    {item.giving && item.status === 'requested' && (
                      <button
                        type="button"
                        className="archive-action"
                        disabled={busy}
                        onClick={() =>
                          void post<Review>({ action: 'review', id: item.id }).then(
                            (result) => result && setReview({ ...result, id: item.id }),
                          )
                        }
                      >
                        Review
                      </button>
                    )}
                    {!item.giving && item.status === 'approved' && (
                      <button
                        type="button"
                        className="archive-action"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm('Back up this tree and copy the people into it?'))
                            void post({ action: 'run', id: item.id });
                        }}
                      >
                        Merge now
                      </button>
                    )}
                    {['offered', 'requested', 'approved'].includes(item.status) && (
                      <button
                        type="button"
                        className="archive-action archive-action--outline"
                        disabled={busy}
                        onClick={() => void post({ action: 'cancel', id: item.id })}
                      >
                        Cancel
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </main>
  );
}
