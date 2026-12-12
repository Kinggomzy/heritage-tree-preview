'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import type { HistoryDetail, HistoryEntry, UndoJob, UndoPreview } from '@/lib/gramps/history';

type Props = {
  treeId: string;
  revision?: string;
  objectClass?: string;
  handle?: string;
  page: string;
};
function date(value: string | null) {
  return value
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'long',
        timeZone: 'UTC',
      }).format(new Date(value))
    : 'Time unavailable';
}
async function response<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Change history is unavailable.');
  return data as T;
}
function Actor({ entry }: { entry: HistoryEntry }) {
  return (
    <>
      <p className="archive-profile-meta">
        {entry.timestamp ? (
          <time dateTime={entry.timestamp}>{date(entry.timestamp)}</time>
        ) : (
          date(null)
        )}{' '}
        · {entry.actor}
      </p>
      {entry.serviceActor && (
        <p className="archive-profile-meta">
          The genealogy service recorded this change. The individual product editor was not recorded
          in this revision.
        </p>
      )}
    </>
  );
}
export function HistoryWorkspace({ treeId, revision, objectClass, handle, page }: Props) {
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const api = `/api/trees/${encodeURIComponent(treeId)}/history`;
  const scope = new URLSearchParams();
  if (objectClass) scope.set('class', objectClass);
  if (handle) scope.set('handle', handle);
  scope.set('page', page);
  const listHref = `${base}/history?${scope}`;
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [detail, setDetail] = useState<HistoryDetail>();
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [preview, setPreview] = useState<UndoPreview>();
  const [job, setJob] = useState<UndoJob>();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [actionError, setActionError] = useState('');
  const [submissionUnknown, setSubmissionUnknown] = useState(false);
  const [paused, setPaused] = useState(false);
  const busyRef = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const query = scope.toString();
  useEffect(() => {
    const controller = new AbortController();
    void response<{ revision?: HistoryDetail; history?: HistoryEntry[]; hasMore?: boolean }>(
      revision ? `${api}/${encodeURIComponent(revision)}` : `${api}?${query}`,
      { signal: controller.signal },
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setError('');
        if (revision) {
          setDetail(data.revision);
          setJob(data.revision?.undoJob);
        } else {
          setEntries(data.history || []);
          setHasMore(data.hasMore === true);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'History could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [api, revision, query, version]);
  const undoUrl = `${api}/${encodeURIComponent(revision || '')}/undo`;
  const jobTicket = job?.ticket;
  const jobState = job?.state;
  function reload() {
    setError('');
    setLoading(true);
    setVersion((v) => v + 1);
  }
  async function action(kind: 'preview' | 'undo' | 'check') {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError('');
    if (kind === 'preview') {
      setJob(undefined);
      setPreview(undefined);
    }
    try {
      const data = await response<{ preview?: UndoPreview; job?: UndoJob }>(undoUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: kind,
          ticket: kind === 'undo' ? preview?.ticket : job?.ticket,
          confirmed: kind === 'undo',
        }),
      });
      if (!alive.current) return;
      if (kind === 'preview') setPreview(data.preview);
      if (data.job) {
        setJob(data.job);
        setPaused(false);
        setConfirm(false);
        setSubmissionUnknown(false);
        if (data.job.state === 'complete') setVersion((v) => v + 1);
      }
    } catch (reason) {
      if (!alive.current) return;
      setActionError(
        reason instanceof Error ? reason.message : 'The operation could not be checked.',
      );
      if (kind === 'undo') {
        setSubmissionUnknown(true);
        setConfirm(false);
      }
    } finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (!jobTicket || jobState !== 'processing' || paused) return;
    const controller = new AbortController();
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const data = await response<{ job: UndoJob }>(undoUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'check', ticket: jobTicket }),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setJob(data.job);
        if (data.job.state === 'complete') setVersion((v) => v + 1);
        if (data.job.state !== 'processing') return;
        if (++count >= 45) {
          setPaused(true);
          return;
        }
        timer = setTimeout(() => void poll(), 2000);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setActionError(
            reason instanceof Error ? reason.message : 'Undo status could not be checked.',
          );
          setPaused(true);
        }
      }
    };
    timer = setTimeout(() => void poll(), 2000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [jobTicket, jobState, paused, undoUrl]);
  const pagination = (value: number) => {
    const params = new URLSearchParams(query);
    params.set('page', String(value));
    return `${base}/history?${params}`;
  };
  return (
    <main className="workspace archive-workspace history-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        {revision ? (
          <>
            <Link href={listHref}>Change history</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Revision {revision}</span>
          </>
        ) : (
          <span aria-current="page">Change history</span>
        )}
      </nav>
      <header>
        <h1 className="workspace__title">
          {revision ? `Revision ${revision}` : 'A record of every change.'}
        </h1>
        <p className="workspace__lede">
          {revision
            ? 'Compare the recorded details before and after this change.'
            : 'Follow the changes that shaped this family archive. Newest changes appear first.'}
        </p>
      </header>
      {objectClass && !revision && (
        <section className="archive-profile">
          <h2>{objectClass} history</h2>
          <p>Showing changes to the record selected from its profile.</p>
          <Link href={`${base}/history`}>Show the whole tree</Link>
        </section>
      )}
      <div className="history-status" role="status" aria-live="polite">
        {loading ? 'Opening change history…' : ''}
      </div>
      {error ? (
        <section className="archive-profile" role="alert">
          <h2>History could not be opened</h2>
          <p>{error}</p>
          <button type="button" onClick={reload}>
            Try again
          </button>{' '}
          <Link href="/sign-in">Sign in</Link>
        </section>
      ) : !loading && !revision ? (
        <>
          {!entries.length ? (
            <section className="archive-profile">
              <h2>No recorded changes on this page</h2>
              <p>New edits will appear here after they have been saved.</p>
            </section>
          ) : (
            <ol className="history-timeline">
              {entries.map((entry, index) => (
                <li className="archive-profile" key={`${entry.id}-${index}`}>
                  <h2>{entry.description}</h2>
                  <Actor entry={entry} />
                  <p>
                    {entry.changeCount} record{entry.changeCount === 1 ? '' : 's'} changed
                  </p>
                  {entry.id ? (
                    <Link href={`${listHref}&revision=${entry.id}`}>Compare this revision</Link>
                  ) : (
                    <p>Full transaction details are unavailable for this older change.</p>
                  )}
                </li>
              ))}
            </ol>
          )}
          <nav className="history-pagination" aria-label="History pages">
            {Number(page) > 1 && <Link href={pagination(Number(page) - 1)}>Newer changes</Link>}
            <span>Page {page}</span>
            {hasMore && <Link href={pagination(Number(page) + 1)}>Older changes</Link>}
            <Link
              href={`${base}/history?${objectClass && handle ? new URLSearchParams({ class: objectClass, handle, page: '1' }) : 'page=1'}`}
            >
              Latest changes
            </Link>
          </nav>
        </>
      ) : null}
      {!loading && !error && detail && (
        <>
          <section className="archive-profile">
            <h2>{detail.description}</h2>
            <Actor entry={detail} />
            <p>
              {detail.changes.length} record{detail.changes.length === 1 ? '' : 's'} in this
              revision. Times shown in UTC.
            </p>
            {objectClass && (
              <p>
                This comparison includes the entire transaction, including other records changed
                with the selected {objectClass.toLowerCase()}.
              </p>
            )}
          </section>
          <section aria-label="Revision comparison" className="history-comparison">
            {!detail.changes.length && (
              <p>No supported record snapshots are available for this revision.</p>
            )}
            {detail.changes.map((change, index) => (
              <details
                className="archive-profile history-record"
                key={`${change.kind}-${change.handle}-${index}`}
                open={index === 0}
              >
                <summary>
                  <strong>
                    {change.action} · {change.label}
                  </strong>
                  <span>{change.kind}</span>
                </summary>
                {change.path && (
                  <p>
                    <Link href={change.path}>Open current record</Link>
                  </p>
                )}
                {!change.fields.length && (
                  <p>
                    No visible field differences. Internal or derived record metadata may have
                    changed.
                  </p>
                )}
                <dl>
                  {change.fields.map((field) => (
                    <div className="history-field" key={field.label}>
                      <dt>{field.label}</dt>
                      <dd>
                        <div>
                          <span>Before</span>
                          <p>{field.before}</p>
                        </div>
                        <div>
                          <span>After</span>
                          <p>{field.after}</p>
                        </div>
                      </dd>
                    </div>
                  ))}
                </dl>
                {change.truncated && <p>Showing the first 120 changed fields in this record.</p>}
              </details>
            ))}
          </section>
          <section className="archive-profile history-undo" aria-busy={busy}>
            <h2>Undo this revision</h2>
            <p>
              Undo reverses every record change in this revision and creates a new history entry. It
              does not restore deleted photo or document files. Later edits can prevent undo.
            </p>
            {!detail.canUndo ? (
              <p>Only this tree’s owner or administrator can undo a revision.</p>
            ) : (
              <>
                {job && (
                  <div role="status">
                    <p>
                      {job.state === 'processing'
                        ? 'Gramps is undoing this revision. Leaving this page does not cancel the work.'
                        : job.state === 'complete'
                          ? 'Undo completed. Review the latest changes or current records.'
                          : job.state === 'failed'
                            ? 'Gramps could not complete this undo. A record may have changed. Reopen the review before trying again.'
                            : 'The undo outcome is not confirmed. Review the latest tree history before starting another undo.'}
                    </p>
                    {job.state === 'processing' && paused && (
                      <button type="button" disabled={busy} onClick={() => void action('check')}>
                        Check undo again
                      </button>
                    )}
                    <Link href={`${base}/history`}>Review latest history</Link>
                  </div>
                )}
                {actionError && <p role="alert">{actionError}</p>}
                {submissionUnknown ? (
                  <>
                    <p>
                      The submission may have reached the server. Check the same submission before
                      starting another undo.
                    </p>
                    <button type="button" disabled={busy} onClick={() => void action('undo')}>
                      {busy ? 'Checking submission…' : 'Check undo submission'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setSubmissionUnknown(false);
                        setPreview(undefined);
                        setVersion((v) => v + 1);
                      }}
                    >
                      Reload revision and operation
                    </button>
                  </>
                ) : (
                  <>
                    {!job || job.state === 'failed' ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPreview(undefined);
                          void action('preview');
                        }}
                      >
                        {busy ? 'Checking records…' : 'Review undo availability'}
                      </button>
                    ) : null}
                    {preview && !job && (
                      <div className="history-undo-review">
                        <h3>Undo review</h3>
                        <p>{preview.count} record changes in this undo review.</p>
                        {preview.canUndo ? (
                          <>
                            <p>
                              No conflicts were found. Gramps will check again when applying the
                              undo.
                            </p>
                            <button
                              type="button"
                              disabled={busy || !preview.ticket}
                              onClick={() => setConfirm(true)}
                            >
                              Undo revision {revision}
                            </button>
                          </>
                        ) : (
                          <>
                            <p>Undo is unavailable. These records need review:</p>
                            <ul>
                              {preview.conflicts.map((conflict, index) => (
                                <li key={index}>
                                  <strong>
                                    {conflict.kind} · {conflict.label}
                                  </strong>
                                  <p>{conflict.reason}</p>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </section>
          <ConfirmDialog
            open={confirm}
            title={`Undo revision ${revision}?`}
            description={`Reverse all ${preview?.count || 0} record changes in this revision. This can remove records originally added by it or restore records it deleted. Deleted media files are not restored. Later conflicting edits will stop the undo.`}
            confirmLabel="Undo revision"
            busyLabel="Submitting undo…"
            busy={busy}
            error={actionError}
            onCancel={() => setConfirm(false)}
            onConfirm={() => void action('undo')}
          />
        </>
      )}
    </main>
  );
}
