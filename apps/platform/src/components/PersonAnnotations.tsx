'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

type Note = { handle: string; text: string; styled: boolean; private: boolean; change?: number };
type Tag = { handle: string; name: string };
type Data = { notes: Note[]; tags: Tag[]; attachedTags: string[] };
type Review = { kind: 'note' | 'tag'; handle: string; label: string };
export function PersonAnnotations({
  treeId,
  handle,
  person,
  canEdit,
  onSaved,
}: {
  treeId: string;
  handle: string;
  person: { change?: number };
  canEdit: boolean;
  onSaved: (value: { change?: number }) => void;
}) {
  const id = useId();
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/people/${encodeURIComponent(handle)}/annotations`;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [recovery, setRecovery] = useState<{ kind: 'note' | 'tag'; handle: string } | null>(null);
  const [noteText, setNoteText] = useState('');
  const [notePrivate, setNotePrivate] = useState(false);
  const [tagName, setTagName] = useState('');
  const [tagChoice, setTagChoice] = useState('');
  const submitting = useRef(false);
  const noteOperation = useRef('');
  const tagOperation = useRef('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load notes and tags.');
        if (!controller.signal.aborted) {
          setData(result);
          setError('');
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load notes and tags.');
      });
    return () => controller.abort();
  }, [endpoint, person.change, revision]);
  async function mutate(body: Record<string, unknown>, success: string) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFailed(false);
    setMessage('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, expectedChange: person.change }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.pendingAttachment) setRecovery(result.pendingAttachment);
        throw new Error(result.error ?? 'The note or tag could not be saved.');
      }
      onSaved(result.person);
      setRevision((value) => value + 1);
      setReview(null);
      setRecovery(null);
      setEditing(null);
      setMessage(success);
      if (body.action === 'create-note' || body.action === 'attach-note') {
        setNoteText('');
        noteOperation.current = '';
      }
      if (body.action === 'create-tag' || body.action === 'attach-tag') {
        setTagName('');
        setTagChoice('');
        tagOperation.current = '';
      }
    } catch (reason) {
      setFailed(true);
      setMessage(
        reason instanceof Error
          ? reason.message
          : 'Connection lost. Check the profile before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const locked = busy || Boolean(editing) || Boolean(recovery);
  return (
    <section className="archive-tool-section" aria-labelledby={`${id}-title`}>
      <div className="archive-section-heading">
        <h2 id={`${id}-title`}>Notes &amp; research tags</h2>
        <p>Keep context close to the person it belongs to.</p>
      </div>
      {error ? (
        <div className="archive-empty" data-glow>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setRevision((value) => value + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : !data ? (
        <p role="status">Opening notes and tags…</p>
      ) : (
        <div className="archive-person-details">
          <section className="archive-profile">
            <h3>Person notes</h3>
            <p>
              Notes can be shared by several records. Editing a note updates it everywhere it is
              used. Removing it here only detaches it from this person.
            </p>
            {!data.notes.length && <p>No notes are attached yet.</p>}
            <ul className="archive-detail-entries">
              {data.notes.map((note) => (
                <li key={note.handle}>
                  {editing?.handle === note.handle ? (
                    <form
                      noValidate
                      aria-busy={busy}
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!event.currentTarget.reportValidity()) return;
                        const form = new FormData(event.currentTarget);
                        void mutate(
                          {
                            action: 'update-note',
                            reference: note.handle,
                            expectedNoteChange: editing.change,
                            text: String(form.get('text')),
                            private: form.get('private') === 'on',
                            plainTextAcknowledged: form.get('plainText') === 'on',
                          },
                          'Shared note saved.',
                        );
                      }}
                    >
                      <div className="auth-field">
                        <label htmlFor={`${id}-edit-note`}>Edit shared note</label>
                        <textarea
                          className="archive-note-input resize-none"
                          id={`${id}-edit-note`}
                          name="text"
                          rows={8}
                          maxLength={100_000}
                          required
                          defaultValue={editing.text}
                          disabled={busy}
                        />
                      </div>
                      <label className="archive-checkbox">
                        <input
                          type="checkbox"
                          name="private"
                          defaultChecked={editing.private}
                          disabled={busy}
                        />
                        <span>Keep this note private from viewers wherever it is used.</span>
                      </label>
                      {editing.styled && (
                        <label className="archive-checkbox">
                          <input type="checkbox" name="plainText" required disabled={busy} />
                          <span>
                            I understand saving replaces this note’s text formatting with plain
                            text.
                          </span>
                        </label>
                      )}
                      <div className="archive-inline-actions">
                        <button type="submit" disabled={busy}>
                          {busy ? 'Saving…' : 'Save shared note'}
                        </button>
                        <button type="button" disabled={busy} onClick={() => setEditing(null)}>
                          Discard changes
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <details>
                        <summary>
                          {note.text.slice(0, 140) || 'Person note'}
                          {note.private ? ' · Private' : ''}
                        </summary>
                        <p className="archive-note-text">{note.text}</p>
                        {note.styled && (
                          <p>
                            Text view shown. Existing formatting is preserved until you choose to
                            replace it.
                          </p>
                        )}
                      </details>
                      {canEdit && (
                        <div className="archive-inline-actions">
                          <Link
                            href={`/app/tree/${encodeURIComponent(treeId)}/history?class=Note&handle=${encodeURIComponent(note.handle)}`}
                          >
                            View note history
                          </Link>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              setEditing(note);
                              setMessage('');
                            }}
                          >
                            Edit shared note
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              setReview({ kind: 'note', handle: note.handle, label: 'this note' });
                              setMessage('');
                              setFailed(false);
                            }}
                          >
                            Detach note
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
            {canEdit && (
              <form
                noValidate
                aria-busy={busy}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!event.currentTarget.reportValidity()) return;
                  if (!noteOperation.current)
                    noteOperation.current = crypto.randomUUID().replaceAll('-', '');
                  void mutate(
                    {
                      action: 'create-note',
                      operationId: noteOperation.current,
                      text: noteText,
                      private: notePrivate,
                    },
                    'Note created and attached.',
                  );
                }}
              >
                <div className="auth-field">
                  <label htmlFor={`${id}-new-note`}>Add a note</label>
                  <textarea
                    className="archive-note-input resize-none"
                    id={`${id}-new-note`}
                    rows={5}
                    maxLength={100_000}
                    required
                    disabled={locked}
                    value={noteText}
                    onChange={(event) => setNoteText(event.target.value)}
                  />
                </div>
                <label className="archive-checkbox">
                  <input
                    type="checkbox"
                    checked={notePrivate}
                    disabled={locked}
                    onChange={(event) => setNotePrivate(event.target.checked)}
                  />
                  <span>Keep the new note private from viewers.</span>
                </label>
                <button type="submit" disabled={locked}>
                  {busy ? 'Saving…' : 'Add note'}
                </button>
              </form>
            )}
          </section>
          <section className="archive-profile">
            <h3>Research tags</h3>
            <p>Tags help organize research. Detaching a tag here preserves it on other records.</p>
            {!data.attachedTags.length && <p>No tags are attached yet.</p>}
            <ul className="archive-detail-entries">
              {data.attachedTags.map((reference) => {
                const tag = data.tags.find((value) => value.handle === reference);
                return (
                  <li key={reference}>
                    <strong>{tag?.name || 'Recorded tag'}</strong>
                    {canEdit && (
                      <p>
                        <Link
                          href={`/app/tree/${encodeURIComponent(treeId)}/history?class=Tag&handle=${encodeURIComponent(reference)}`}
                        >
                          View tag history
                        </Link>
                      </p>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          setReview({
                            kind: 'tag',
                            handle: reference,
                            label: tag?.name || 'this tag',
                          });
                          setMessage('');
                          setFailed(false);
                        }}
                      >
                        Detach tag
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {canEdit && (
              <>
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (event.currentTarget.reportValidity())
                      void mutate({ action: 'attach-tag', reference: tagChoice }, 'Tag attached.');
                  }}
                >
                  <div className="auth-field">
                    <label htmlFor={`${id}-tag-choice`}>Choose an existing tag</label>
                    <select
                      id={`${id}-tag-choice`}
                      value={tagChoice}
                      required
                      disabled={locked}
                      onChange={(event) => setTagChoice(event.target.value)}
                    >
                      <option value="">Choose a tag</option>
                      {data.tags
                        .filter((tag) => !data.attachedTags.includes(tag.handle))
                        .map((tag) => (
                          <option key={tag.handle} value={tag.handle}>
                            {tag.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <button type="submit" disabled={locked || !tagChoice}>
                    Attach tag
                  </button>
                </form>
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!event.currentTarget.reportValidity()) return;
                    if (!tagOperation.current)
                      tagOperation.current = crypto.randomUUID().replaceAll('-', '');
                    void mutate(
                      { action: 'create-tag', operationId: tagOperation.current, text: tagName },
                      'Tag created and attached.',
                    );
                  }}
                >
                  <div className="auth-field">
                    <label htmlFor={`${id}-new-tag`}>Or create a tag</label>
                    <input
                      id={`${id}-new-tag`}
                      value={tagName}
                      maxLength={100}
                      required
                      disabled={locked}
                      onChange={(event) => setTagName(event.target.value)}
                    />
                  </div>
                  <button type="submit" disabled={locked}>
                    Create and attach tag
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
      {recovery && (
        <section className="archive-empty" data-glow>
          <h3>Finish attaching the saved {recovery.kind}</h3>
          <p>The {recovery.kind} already exists in this tree. This retries only its attachment.</p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void mutate(
                { action: `attach-${recovery.kind}`, reference: recovery.handle },
                'Saved record attached.',
              )
            }
          >
            Retry attachment
          </button>
        </section>
      )}
      {!review && message && (
        <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(review)}
        title={`Detach ${review?.kind || 'record'}?`}
        description={`Detach ${review?.label || 'this item'} from this person? Its original record and other attachments are preserved.`}
        confirmLabel="Detach from person"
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
              { action: `detach-${review.kind}`, reference: review.handle },
              'Record detached from this person.',
            );
        }}
      />
    </section>
  );
}
