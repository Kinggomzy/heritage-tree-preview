'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Pagination, paginate } from '@/components/Pagination';

type Level = 'public' | 'placeholder' | 'hidden';
type Row = {
  handle: string;
  name: string;
  born: number | null;
  died: number | null;
  markedPrivate: boolean;
  chosen: Level | null;
  shown: Level;
  automatic: Level;
};
type State = {
  listed: boolean;
  tagline: string;
  featured: boolean;
  featureRequested: boolean;
  canList: boolean;
  canEdit: boolean;
  people: Row[];
};

const LEVEL_LABEL: Record<Level, string> = {
  public: 'Shown by name',
  placeholder: 'Private member',
  hidden: 'Not shown',
};

export function PublicListing({ treeId }: { treeId: string }) {
  const api = `/api/trees/${encodeURIComponent(treeId)}/public`;
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [tagline, setTagline] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(api, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'Unable to open the public listing.');
        setState(body);
        setTagline(body.tagline);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to open the public listing.');
      });
    return () => controller.abort();
  }, [api]);

  const rows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return (state?.people ?? []).filter(
      (row) => !needle || row.name.toLocaleLowerCase().includes(needle),
    );
  }, [state, query]);
  const shown = paginate(rows, page, 15);
  const counts = useMemo(() => {
    const tally = { public: 0, placeholder: 0, hidden: 0 };
    for (const row of state?.people ?? []) tally[row.shown] += 1;
    return tally;
  }, [state]);

  async function save(body: Record<string, unknown>, method: 'PATCH' | 'PUT', done: string) {
    if (busy) return false;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(api, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to save that.');
      setMessage(done);
      return result as Record<string, unknown>;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save that.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function setListed(listed: boolean) {
    const result = await save(
      { listed, tagline },
      'PATCH',
      listed ? 'Your tree is listed.' : 'Your tree is no longer listed.',
    );
    if (result)
      setState(
        (current) =>
          current && {
            ...current,
            listed,
            tagline,
            featured: result.featured === true,
            featureRequested: result.featureRequested === true,
          },
      );
  }

  async function askToFeature(request: boolean) {
    const result = await save(
      { requestFeature: request },
      'PATCH',
      request ? 'Request sent. We will review it.' : 'Request withdrawn.',
    );
    if (result)
      setState(
        (current) => current && { ...current, featureRequested: result.featureRequested === true },
      );
  }

  async function choose(row: Row, value: string) {
    const level = value === 'auto' ? null : (value as Level);
    const result = await save({ handle: row.handle, level }, 'PUT', 'Saved.');
    if (!result) return;
    setState(
      (current) =>
        current && {
          ...current,
          people: current.people.map((item) =>
            item.handle === row.handle
              ? {
                  ...item,
                  chosen: level,
                  shown: item.markedPrivate ? 'hidden' : (level ?? item.automatic),
                }
              : item,
          ),
        },
    );
  }

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`/app/tree/${encodeURIComponent(treeId)}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Public listing</span>
      </nav>
      <h1 className="workspace__title">
        Share your tree
        <br />
        <em>on your terms.</em>
      </h1>
      <p className="workspace__lede">
        A listed tree appears on the site for anyone to browse, read-only. You decide how each
        person shows: by name, as a private member, or not at all.
      </p>
      {error && (
        <p role="alert" className="archive-form-status">
          {error}
        </p>
      )}
      {!state && !error && <p role="status">Loading…</p>}
      {state && (
        <>
          <section className="archive-profile" aria-labelledby="listing-heading">
            <h2 id="listing-heading">
              {state.listed ? 'This tree is listed' : 'This tree is private'}
            </h2>
            <p>
              {state.listed
                ? 'Visitors can open it from the site. Private records and people you hide stay out of it.'
                : 'Only the people you invite can see it. Listing is off until the owner turns it on.'}
            </p>
            {state.canList ? (
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void setListed(state.listed);
                }}
              >
                <label htmlFor="tagline">One line about your family (optional)</label>
                <input
                  id="tagline"
                  maxLength={140}
                  value={tagline}
                  disabled={busy}
                  onChange={(event) => setTagline(event.target.value)}
                  placeholder="For example, Saraswat Brahmins of coastal Karnataka"
                />
                <div className="archive-inline-actions">
                  <button type="submit" disabled={busy || !state.listed}>
                    Save line
                  </button>
                  <button
                    type="button"
                    className={state.listed ? 'archive-action archive-action--outline' : undefined}
                    disabled={busy}
                    onClick={() => void setListed(!state.listed)}
                  >
                    {state.listed ? 'Stop listing this tree' : 'List this tree publicly'}
                  </button>
                </div>
              </form>
            ) : (
              <p>Only the tree owner can list or unlist it.</p>
            )}
            {state.canList && state.listed && (
              <p className="archive-inline-actions">
                {state.featured ? (
                  <span role="status">Featured on the homepage.</span>
                ) : state.featureRequested ? (
                  <>
                    <span role="status">Waiting for review to be featured on the homepage.</span>
                    <button type="button" disabled={busy} onClick={() => void askToFeature(false)}>
                      Withdraw request
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => void askToFeature(true)}>
                    Ask to be featured on the homepage
                  </button>
                )}
              </p>
            )}
            {message && (
              <p role="status" className="archive-form-status">
                {message}
              </p>
            )}
          </section>

          {state.canEdit ? (
            <section className="archive-profile" aria-labelledby="people-heading">
              <h2 id="people-heading">How each person appears</h2>
              <p>
                {counts.public} by name, {counts.placeholder} as a private member, {counts.hidden}{' '}
                not shown. Without a choice, people who have died show by name and everyone else
                shows as a private member. Records marked private are never shown.
              </p>
              <label htmlFor="find">Find a person</label>
              <input
                id="find"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
              <ul className="publicity-list">
                {shown.items.map((row) => (
                  <li key={row.handle}>
                    <span className="publicity-list__who">
                      <strong>{row.name}</strong>
                      <small>
                        {row.born ?? '—'}
                        {row.died !== null ? ` – ${row.died || '?'}` : ''}
                        {row.markedPrivate ? ' · marked private' : ''}
                      </small>
                    </span>
                    <span className="publicity-list__now">{LEVEL_LABEL[row.shown]}</span>
                    <select
                      aria-label={`How ${row.name} appears`}
                      value={row.chosen ?? 'auto'}
                      disabled={busy || row.markedPrivate}
                      onChange={(event) => void choose(row, event.target.value)}
                    >
                      <option value="auto">Automatic ({LEVEL_LABEL[row.automatic]})</option>
                      <option value="public">Show by name</option>
                      <option value="placeholder">Private member</option>
                      <option value="hidden">Do not show</option>
                    </select>
                  </li>
                ))}
              </ul>
              <Pagination {...shown} onPage={setPage} label="People pages" />
            </section>
          ) : (
            <p className="archive-form-status">Editors can choose how each person appears.</p>
          )}
        </>
      )}
    </main>
  );
}
