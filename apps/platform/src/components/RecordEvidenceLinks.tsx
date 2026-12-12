'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

type Choice = { handle: string; label: string };
type EventLink = {
  index: number;
  reference: string;
  label: string;
  role: string;
  private: boolean;
};
type CitationLink = { reference: string; label: string };
type Data = {
  change?: number;
  canEdit: boolean;
  events: Choice[];
  citations: Choice[];
  eventLinks: EventLink[];
  citationLinks: CitationLink[];
};
type Review = {
  kind: 'event' | 'citation';
  reference: string;
  label: string;
  index?: number;
  expectedChange?: number;
};
export function RecordEvidenceLinks({
  treeId,
  kind,
  handle,
  change,
  onSaved,
}: {
  treeId: string;
  kind: 'person' | 'family' | 'event';
  handle: string;
  change?: number;
  onSaved: (record: { change?: number }) => void;
}) {
  const id = useId();
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/evidence-links/${kind}/${encodeURIComponent(handle)}`;
  const base = `/app/tree/${encodeURIComponent(treeId)}/records`;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [eventChoice, setEventChoice] = useState('');
  const [citationChoice, setCitationChoice] = useState('');
  const [editing, setEditing] = useState<(EventLink & { expectedChange?: number }) | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const submitting = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load linked evidence.');
        if (!controller.signal.aborted) {
          setData(result);
          setError('');
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load linked evidence.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setRefreshing(false);
      });
    return () => controller.abort();
  }, [endpoint, change, revision]);
  async function mutate(body: Record<string, unknown>, success: string) {
    if (submitting.current || !data) return;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedChange: data.change, ...body }),
      });
      const result = await response.json();
      if (!response.ok || !result.record)
        throw new Error(result.error ?? 'Unable to save this evidence link.');
      onSaved(result.record);
      setEditing(null);
      setReview(null);
      setMessage(success);
      setRefreshing(true);
      setRevision((value) => value + 1);
      if (body.action === 'attach-event') setEventChoice('');
      if (body.action === 'attach-citation') setCitationChoice('');
    } catch (reason) {
      setFailed(true);
      setMessage(
        reason instanceof Error
          ? reason.message
          : 'Connection lost. Check this record before retrying.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function saveEvent(
    event: React.FormEvent<HTMLFormElement>,
    existing?: EventLink & { expectedChange?: number },
  ) {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    void mutate(
      {
        action: existing ? 'update-event' : 'attach-event',
        reference: existing?.reference || eventChoice,
        index: existing?.index,
        ...(existing ? { expectedChange: existing.expectedChange } : {}),
        role: String(form.get('role') || ''),
        private: form.get('private') === 'on',
      },
      existing ? 'Event role saved.' : 'Event linked.',
    );
  }
  const locked = busy || refreshing || Boolean(editing);
  return (
    <section className="archive-tool-section" aria-labelledby={`${id}-title`}>
      <div className="archive-section-heading">
        <h2 id={`${id}-title`}>Linked evidence</h2>
        <p>Connect this record to the events and precise references behind it.</p>
      </div>
      {error ? (
        <div className="archive-empty" data-glow>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setRefreshing(true);
              setRevision((value) => value + 1);
            }}
          >
            Reload links
          </button>
        </div>
      ) : !data ? (
        <p role="status">Opening linked evidence…</p>
      ) : (
        <div className="archive-person-details">
          {kind !== 'event' && (
            <section className="archive-profile">
              <h3>Events in this story</h3>
              <p>
                Link an existing event and record this {kind === 'person' ? 'person’s' : 'family’s'}{' '}
                role. Detaching keeps the event in the tree.
              </p>
              {!data.eventLinks.length && <p>No events are linked here yet.</p>}
              <ul className="archive-detail-entries">
                {data.eventLinks.map((link) => (
                  <li key={`${link.reference}-${link.index}`}>
                    <h4>
                      <Link href={`${base}/event/${encodeURIComponent(link.reference)}`}>
                        {link.label}
                      </Link>
                    </h4>
                    {editing?.index === link.index ? (
                      <form
                        noValidate
                        aria-busy={busy}
                        onSubmit={(event) => saveEvent(event, editing)}
                      >
                        <div className="auth-field">
                          <label htmlFor={`${id}-edit-role`}>Role in this event</label>
                          <input
                            id={`${id}-edit-role`}
                            name="role"
                            required
                            maxLength={100}
                            defaultValue={editing.role}
                            disabled={busy}
                          />
                          <p>
                            For example, Primary, Family, Witness or Informant. A custom role is
                            also allowed.
                          </p>
                        </div>
                        <label className="archive-checkbox">
                          <input
                            type="checkbox"
                            name="private"
                            defaultChecked={editing.private}
                            disabled={busy}
                          />
                          <span>Keep this event connection private from viewers.</span>
                        </label>
                        <div className="archive-inline-actions">
                          <button type="submit" disabled={busy}>
                            {busy ? 'Saving…' : 'Save event role'}
                          </button>
                          <button type="button" disabled={busy} onClick={() => setEditing(null)}>
                            Discard changes
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p>
                          {link.role}
                          {link.private ? ' · Private connection' : ''}
                        </p>
                        {data.canEdit && (
                          <div className="archive-inline-actions">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => {
                                setEditing({ ...link, expectedChange: data.change });
                                setMessage('');
                              }}
                            >
                              Edit event role
                            </button>
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => {
                                setReview({ kind: 'event', ...link, expectedChange: data.change });
                                setMessage('');
                                setFailed(false);
                              }}
                            >
                              Detach event
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {data.canEdit && (
                <form noValidate aria-busy={busy} onSubmit={(event) => saveEvent(event)}>
                  <div className="auth-field">
                    <label htmlFor={`${id}-event`}>Choose an event</label>
                    <select
                      id={`${id}-event`}
                      required
                      disabled={locked}
                      value={eventChoice}
                      onChange={(event) => setEventChoice(event.target.value)}
                    >
                      <option value="">Choose an event to link</option>
                      {data.events
                        .filter(
                          (event) =>
                            !data.eventLinks.some((link) => link.reference === event.handle),
                        )
                        .map((event) => (
                          <option key={event.handle} value={event.handle}>
                            {event.label}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="auth-field">
                    <label htmlFor={`${id}-role`}>Role in this event</label>
                    <input
                      id={`${id}-role`}
                      name="role"
                      required
                      maxLength={100}
                      defaultValue={kind === 'person' ? 'Primary' : 'Family'}
                      disabled={locked}
                    />
                    <p>For example, Primary, Family, Witness or Informant.</p>
                  </div>
                  <label className="archive-checkbox">
                    <input type="checkbox" name="private" disabled={locked} />
                    <span>Keep this event connection private from viewers.</span>
                  </label>
                  <button type="submit" disabled={locked || !eventChoice}>
                    Link event
                  </button>
                  <p>
                    <Link href={`${base}/event`}>Create or find an event</Link>
                  </p>
                </form>
              )}
            </section>
          )}
          <section className="archive-profile">
            <h3>Citations that support this record</h3>
            <p>
              Link a precise source reference. Detaching preserves the citation and its other uses.
            </p>
            {!data.citationLinks.length && <p>No citations are linked here yet.</p>}
            <ul className="archive-detail-entries">
              {data.citationLinks.map((link) => (
                <li key={link.reference}>
                  <h4>
                    <Link href={`${base}/citation/${encodeURIComponent(link.reference)}`}>
                      {link.label}
                    </Link>
                  </h4>
                  {data.canEdit && (
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        setReview({ kind: 'citation', ...link, expectedChange: data.change });
                        setMessage('');
                        setFailed(false);
                      }}
                    >
                      Detach citation
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {data.canEdit && (
              <form
                noValidate
                aria-busy={busy}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (event.currentTarget.reportValidity())
                    void mutate(
                      { action: 'attach-citation', reference: citationChoice },
                      'Citation linked.',
                    );
                }}
              >
                <div className="auth-field">
                  <label htmlFor={`${id}-citation`}>Choose a citation</label>
                  <select
                    id={`${id}-citation`}
                    required
                    disabled={locked}
                    value={citationChoice}
                    onChange={(event) => setCitationChoice(event.target.value)}
                  >
                    <option value="">Choose a citation to link</option>
                    {data.citations
                      .filter(
                        (citation) =>
                          !data.citationLinks.some((link) => link.reference === citation.handle),
                      )
                      .map((citation) => (
                        <option key={citation.handle} value={citation.handle}>
                          {citation.label}
                        </option>
                      ))}
                  </select>
                </div>
                <button type="submit" disabled={locked || !citationChoice}>
                  Link citation
                </button>
                <p>
                  <Link href={`${base}/citation`}>Create or find a citation</Link>
                </p>
              </form>
            )}
          </section>
        </div>
      )}
      {refreshing && <p role="status">Refreshing linked evidence…</p>}
      {!review && message && (
        <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(review)}
        title={`Detach this ${review?.kind || 'record'}?`}
        description={`Remove the connection to “${review?.label || 'this record'}”? The original record and other attachments are preserved.`}
        confirmLabel="Detach evidence"
        busy={busy}
        busyLabel="Detaching…"
        error={failed ? message : ''}
        onCancel={() => {
          if (!busy) {
            setReview(null);
            setMessage('');
          }
        }}
        onConfirm={() => {
          if (review)
            void mutate(
              {
                action: `detach-${review.kind}`,
                reference: review.reference,
                index: review.index,
                expectedChange: review.expectedChange,
              },
              'Evidence detached.',
            );
        }}
      />
    </section>
  );
}
