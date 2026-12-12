'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import { dateLabel } from '@/lib/gramps/dates';
import type {
  DuplicateCandidate,
  MergePersonReview,
  MergeReview,
} from '@/lib/gramps/duplicate-types';

export function DuplicateReviewWorkspace({ treeId }: { treeId: string }) {
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/duplicates`;
  const [candidates, setCandidates] = useState<DuplicateCandidate[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [selection, setSelection] = useState({ primary: '', duplicate: '' });
  const [review, setReview] = useState<MergeReview | null>(null);
  const [scan, setScan] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [survivor, setSurvivor] = useState('');
  const lock = useRef(false);
  const comparisonHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (review) comparisonHeading.current?.focus();
  }, [review]);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to scan for matches.');
        if (!controller.signal.aborted) setCandidates(data.candidates || []);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to scan for matches.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, scan]);

  async function post(body: unknown) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'This operation could not be completed.');
    return data;
  }
  async function compare(primary: string, duplicate: string) {
    if (lock.current) return;
    if (!primary || !duplicate || primary === duplicate) {
      setError('Choose two different person records to compare.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    setReview(null);
    try {
      const data = await post({
        action: 'review',
        primaryHandle: primary,
        duplicateHandle: duplicate,
      });
      setSelection({ primary, duplicate });
      setReview(data.review);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to compare records.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function merge() {
    if (lock.current || !review?.ticket) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const data = await post({ action: 'merge', confirmed: true, ticket: review.ticket });
      if (data.state === 'complete') {
        setSurvivor(data.primaryHandle);
        setNotice('Merge completed. Open the retained person to review the combined record.');
        setLoading(true);
        setScan((value) => value + 1);
      } else if (data.state === 'rejected') {
        setNotice(
          'Gramps rejected this merge. Spouses and parent–child pairs cannot be merged. Refresh both records and open a new comparison before proceeding.',
        );
      } else {
        setNotice(
          'The merge outcome needs administrator review. Do not submit another merge for either person. Check both records and tree history with your administrator.',
        );
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'The merge outcome is unknown. Ask your administrator to review history before any new attempt.',
      );
    } finally {
      setConfirm(false);
      setReview(null);
      lock.current = false;
      setBusy(false);
    }
  }
  function card(person: MergePersonReview, label: string) {
    return (
      <article className="tree-launcher__card">
        <span>{label}</span>
        <h3>{person.name}</h3>
        <p>
          {person.reference} · {person.private ? 'Private' : 'Public within tree permissions'}
        </p>
        <dl>
          <dt>Birth</dt>
          <dd>{dateLabel(person.birth)}</dd>
          <dt>Death</dt>
          <dd>{dateLabel(person.death)}</dd>
          <dt>Other names</dt>
          <dd>{person.alternateNames.join('; ') || 'Not recorded'}</dd>
          <dt>Families / parent families</dt>
          <dd>
            {person.families} / {person.parentFamilies}
          </dd>
          <dt>Media / notes / citations</dt>
          <dd>
            {person.media} / {person.notes} / {person.citations}
          </dd>
        </dl>
        <Link
          href={`${base}/people/${encodeURIComponent(person.handle)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open full person record (new tab)
        </Link>
      </article>
    );
  }
  const visible = candidates.filter((candidate) => !dismissed.has(candidate.key));
  return (
    <main className="workspace archive-workspace duplicate-workspace">
      <p>
        <Link href={`${base}/tree`}>Back to tree</Link>
      </p>
      <h1 className="workspace__title">Review possible matches.</h1>
      <p className="workspace__lede">
        These people share a normalized primary name. This is a starting point for research, not
        proof that they are the same person. Open their full records and evidence before merging.
      </p>
      <button
        type="button"
        disabled={busy || loading}
        onClick={() => {
          setReview(null);
          setDismissed(new Set());
          setLoading(true);
          setError('');
          setScan((value) => value + 1);
        }}
      >
        Scan again
      </button>
      {dismissed.size > 0 && (
        <button type="button" disabled={busy} onClick={() => setDismissed(new Set())}>
          Restore {dismissed.size} dismissed sets
        </button>
      )}
      <p>Dismissals last until you rescan or leave this page.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {survivor && (
        <p>
          <Link href={`${base}/people/${encodeURIComponent(survivor)}`}>Open retained person</Link>
        </p>
      )}
      {loading ? (
        <p role="status">Scanning for exact-name matches…</p>
      ) : !error && visible.length === 0 ? (
        <p role="status">
          {candidates.length
            ? 'All candidate sets are dismissed.'
            : 'No exact-name matches found. Different spellings are not included in this scan.'}
        </p>
      ) : null}
      {!loading &&
        visible.map((candidate) => (
          <section key={candidate.key} className="tree-launcher__card">
            <h2>{candidate.people[0].name}</h2>
            <p>{candidate.people.length} possible matches</p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void compare(String(form.get('primary')), String(form.get('duplicate')));
              }}
            >
              <label>
                Person to retain
                <select
                  name="primary"
                  required
                  disabled={busy}
                  defaultValue={candidate.people[0].handle}
                >
                  {candidate.people.map((person) => (
                    <option key={person.handle} value={person.handle}>
                      {person.name} · {person.reference}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Person to merge into retained record
                <select
                  name="duplicate"
                  required
                  disabled={busy}
                  defaultValue={candidate.people[1].handle}
                >
                  {candidate.people.map((person) => (
                    <option key={person.handle} value={person.handle}>
                      {person.name} · {person.reference}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={busy}>
                {busy ? 'Working…' : 'Compare records'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDismissed((current) => new Set([...current, candidate.key]));
                  setReview(null);
                }}
              >
                Dismiss set for now
              </button>
            </form>
          </section>
        ))}
      {review && (
        <section aria-label="Person comparison">
          <h2 ref={comparisonHeading} tabIndex={-1}>
            Compare before merging
          </h2>
          <div className="tree-launcher">
            {card(review.primary, 'Retained record')}
            {card(review.duplicate, 'Merged record — removed after merge')}
          </div>
          <p>
            Gramps combines the records and updates references, including duplicate families where
            supported. Check conflicting facts and evidence in the full records. There is no
            automatic undo in this screen.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void compare(selection.duplicate, selection.primary)}
          >
            Swap retained person and compare again
          </button>
          {review.canMerge && review.ticket ? (
            <button type="button" disabled={busy} onClick={() => setConfirm(true)}>
              Continue to merge confirmation
            </button>
          ) : (
            <p>Your role allows comparison. An editor or administrator must perform the merge.</p>
          )}
        </section>
      )}
      <ConfirmDialog
        open={confirm && !!review}
        title="Merge these person records?"
        description={
          review
            ? `Retain ${review.primary.name} (${review.primary.reference}) and remove ${review.duplicate.name} (${review.duplicate.reference}) after combining their data. Gramps will update family and other references. Review your backup and both records before confirming.`
            : ''
        }
        confirmLabel="Confirm merge"
        busyLabel="Merging…"
        busy={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={() => void merge()}
      />
    </main>
  );
}
