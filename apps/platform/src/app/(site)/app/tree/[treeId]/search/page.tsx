'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

type Result = {
  handle: string;
  object_type: 'person' | 'family' | 'event' | 'place' | 'source' | 'citation';
  label: string;
};
export default function SearchPage() {
  const { treeId } = useParams<{ treeId: string }>();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  useEffect(() => () => controllerRef.current?.abort(), [treeId]);
  function clear() {
    controllerRef.current?.abort();
    setQuery('');
    setResults([]);
    setError('');
    setSearched(false);
    setBusy(false);
    inputRef.current?.focus();
  }
  async function search(event?: React.FormEvent<HTMLFormElement>, nextPage = 1) {
    event?.preventDefault();
    const q = query.trim();
    if (!q) {
      inputRef.current?.focus();
      return;
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError('');
    setResults([]);
    setSearched(false);
    try {
      const response = await fetch(
        `/api/trees/${encodeURIComponent(treeId)}/search?q=${encodeURIComponent(q)}&page=${nextPage}`,
        { signal: controller.signal },
      );
      const data = (await response.json()) as {
        results?: Result[];
        error?: string;
        hasMore?: boolean;
      };
      if (!response.ok) throw new Error(data.error ?? 'Search is unavailable. Try again.');
      if (!controller.signal.aborted) {
        setResults(data.results ?? []);
        setPage(nextPage);
        setHasMore(Boolean(data.hasMore));
        setSearched(true);
      }
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : 'Search is unavailable. Try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Search</span>
      </nav>
      <h1 className="workspace__title">
        A name. A place.
        <br />
        <em>A thread to follow.</em>
      </h1>
      <p className="workspace__lede">
        Search the people, places, sources, and events in this family tree.
      </p>
      <p>
        Use Ash* for names beginning with Ash, quotation marks for an exact phrase, or OR between
        alternatives. Misspellings are not automatically matched.
      </p>
      <form noValidate onSubmit={search} className="archive-search">
        <label htmlFor="tree-search">Search your archive</label>
        <div>
          <input
            ref={inputRef}
            id="tree-search"
            type="search"
            placeholder="Enter a name, place, or keyword"
            value={query}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
            }}
            onChange={(event) => {
              controllerRef.current?.abort();
              setBusy(false);
              setSearched(false);
              setResults([]);
              setError('');
              setQuery(event.target.value);
            }}
          />
          {query && (
            <button
              type="button"
              className="archive-search__clear"
              aria-label="Clear search"
              onClick={clear}
            >
              ×
            </button>
          )}
        </div>
        <button type="submit" disabled={busy}>
          {busy ? 'Searching…' : 'Search tree'}
        </button>
      </form>
      <div className="archive-result-feedback" aria-live="polite" aria-busy={busy}>
        {busy ? (
          <p>Searching your family archive…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : searched ? (
          <p>
            Page {page} · {results.length} matching {results.length === 1 ? 'record' : 'records'}{' '}
            available to you.
          </p>
        ) : (
          <p>Enter a keyword to begin. Only records available to you will appear.</p>
        )}
      </div>
      {searched && results.length === 0 && (
        <section className="archive-empty" data-glow>
          <h2>No visible matches on this page</h2>
          <p>
            {hasMore
              ? 'More matches may be available on the next page.'
              : 'Try a shorter name, another spelling, or a different place.'}
          </p>
        </section>
      )}
      <ul className="archive-person-list">
        {results.map((result) => {
          const person = result.object_type === 'person';
          const family = result.object_type === 'family';
          const href =
            person || family
              ? `${base}/${person ? 'people' : 'families'}/${encodeURIComponent(result.handle)}`
              : `${base}/records/${result.object_type}/${encodeURIComponent(result.handle)}`;
          return (
            <li key={`${result.object_type}-${result.handle}`}>
              <Link href={href}>
                <span className="archive-person-avatar" aria-hidden="true">
                  {person ? result.label.charAt(0).toUpperCase() : <Icon name="doc" size={20} />}
                </span>
                <span>
                  <strong>{result.label}</strong>
                  <small>{result.object_type} · Open record</small>
                </span>
                <Icon name="arrow" size={16} />
              </Link>
            </li>
          );
        })}
      </ul>
      {searched && (
        <nav className="archive-pagination" aria-label="Search result pages">
          <button
            type="button"
            disabled={busy || page === 1}
            onClick={() => void search(undefined, page - 1)}
          >
            ← Previous
          </button>
          <span>Page {page}</span>
          <button
            type="button"
            disabled={busy || !hasMore}
            onClick={() => void search(undefined, page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </main>
  );
}
