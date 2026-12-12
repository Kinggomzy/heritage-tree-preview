'use client';
import { useRef, useState } from 'react';
type NameRecord = {
  change?: number;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
};
export function PersonNameEditor({
  treeId,
  handle,
  person,
  onSaved,
}: {
  treeId: string;
  handle: string;
  person: NameRecord;
  onSaved: (person: NameRecord) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const firstRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const openedChange = useRef<number | undefined>(undefined);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = new FormData(event.currentTarget);
    const firstName = String(form.get('firstName') ?? '').trim();
    const surname = String(form.get('surname') ?? '').trim();
    if (!firstName && !surname) {
      setStatus('Enter a first name or surname.');
      firstRef.current?.focus();
      return;
    }
    submitting.current = true;
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch(
        `/api/trees/${encodeURIComponent(treeId)}/people/${encodeURIComponent(handle)}/name`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ firstName, surname, expectedChange: openedChange.current }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.person)
        throw new Error(data.error ?? 'The name could not be saved.');
      onSaved(data.person);
      setEditing(false);
      setStatus('Name updated.');
    } catch (reason) {
      setStatus(
        reason instanceof Error ? reason.message : 'The name could not be saved. Try again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="archive-name-editor" aria-label="Edit person name">
      {editing ? (
        <form noValidate onSubmit={save}>
          <h2>Edit primary name</h2>
          <p>Additional surnames and other recorded names are kept.</p>
          <label htmlFor="person-first-name">First name</label>
          <input
            ref={firstRef}
            autoFocus
            id="person-first-name"
            name="firstName"
            maxLength={200}
            defaultValue={person.primary_name?.first_name ?? ''}
          />
          <label htmlFor="person-surname">Primary surname</label>
          <input
            id="person-surname"
            name="surname"
            maxLength={200}
            defaultValue={person.primary_name?.surname_list?.[0]?.surname ?? ''}
          />
          <div className="archive-inline-actions">
            <button disabled={busy} type="submit">
              {busy ? 'Saving…' : 'Save name'}
            </button>
            <button
              disabled={busy}
              type="button"
              onClick={() => {
                setEditing(false);
                setStatus('Changes discarded.');
              }}
            >
              Discard changes
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setStatus('');
            openedChange.current = person.change;
            setEditing(true);
          }}
        >
          Edit name
        </button>
      )}
      <p className="archive-form-status" role="status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}
