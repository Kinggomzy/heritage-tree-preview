'use client';
import { useId, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import {
  detailText,
  detailFieldLimit,
  personDetailSections,
  safePersonUrl,
  type DetailItem,
  type PersonDetailRecord,
  type PersonDetailSection,
} from '@/lib/gramps/person-details';

type Editing = {
  section: PersonDetailSection | 'identity';
  index?: number;
  expectedChange?: number;
};
export function PersonDetails({
  treeId,
  handle,
  person,
  canEdit,
  onSaved,
}: {
  treeId: string;
  handle: string;
  person: PersonDetailRecord;
  canEdit: boolean;
  onSaved: (value: PersonDetailRecord) => void;
}) {
  const id = useId();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const locked = busy || Boolean(editing);
  async function send(body: object, success: string) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const response = await fetch(
        `/api/trees/${encodeURIComponent(treeId)}/people/${encodeURIComponent(handle)}/details`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ expectedChange: person.change, ...body }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.person)
        throw new Error(data.error ?? 'This detail could not be saved.');
      onSaved(data.person);
      setEditing(null);
      setRemoving(null);
      setMessage(success);
    } catch (error) {
      setFailed(true);
      setMessage(
        error instanceof Error
          ? error.message
          : 'Connection lost. Check this profile before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function open(value: Editing) {
    setEditing({ ...value, expectedChange: person.change });
    setFailed(false);
    setMessage('');
  }
  function discard() {
    setEditing(null);
    setFailed(false);
    setMessage('Changes discarded.');
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    if (editing.section === 'identity') {
      void send(
        {
          section: 'identity',
          expectedChange: editing.expectedChange,
          gender: Number(form.get('gender')),
          private: form.get('private') === 'on',
        },
        'Profile settings saved.',
      );
      return;
    }
    const fields: Record<string, string | boolean> = { private: form.get('private') === 'on' };
    for (const field of personDetailSections[editing.section].fields)
      fields[field.key] = String(form.get(field.key) ?? '');
    void send({ ...editing, action: 'save', fields }, 'Person detail saved.');
  }
  function entryTitle(section: PersonDetailSection, item: DetailItem) {
    if (section === 'alternate_names')
      return (
        [detailText(item, 'first_name'), detailText(item, 'surname')].filter(Boolean).join(' ') ||
        'Other recorded name'
      );
    if (section === 'attribute_list') return detailText(item, 'kind') || 'Recorded attribute';
    if (section === 'urls')
      return detailText(item, 'desc') || detailText(item, 'path') || 'Recorded link';
    return (
      [detailText(item, 'street'), detailText(item, 'city'), detailText(item, 'country')]
        .filter(Boolean)
        .join(', ') || 'Recorded address'
    );
  }
  return (
    <section className="archive-tool-section" aria-labelledby={`${id}-title`}>
      <div className="archive-section-heading">
        <h2 id={`${id}-title`}>The details of a life</h2>
        <p>Keep the names, places and references that make this person’s story their own.</p>
      </div>
      <div className="archive-person-details">
        <section className="archive-profile">
          <h3>Record settings</h3>
          {editing?.section === 'identity' ? (
            <form noValidate aria-busy={busy} onSubmit={save}>
              <div className="auth-field">
                <label htmlFor={`${id}-gender`}>Recorded sex</label>
                <select
                  id={`${id}-gender`}
                  name="gender"
                  defaultValue={person.gender ?? 2}
                  disabled={busy}
                >
                  <option value="2">Unknown or not recorded</option>
                  <option value="0">Female</option>
                  <option value="1">Male</option>
                </select>
              </div>
              <label className="archive-checkbox">
                <input
                  type="checkbox"
                  name="private"
                  defaultChecked={person.private}
                  disabled={busy}
                />
                <span>Keep this person’s record private from viewers.</span>
              </label>
              <div className="archive-inline-actions">
                <button disabled={busy} type="submit">
                  {busy ? 'Saving…' : 'Save settings'}
                </button>
                <button type="button" disabled={busy} onClick={discard}>
                  Discard changes
                </button>
              </div>
            </form>
          ) : (
            <>
              <dl className="archive-detail-list">
                <dt>Recorded sex</dt>
                <dd>
                  {person.gender === 0
                    ? 'Female'
                    : person.gender === 1
                      ? 'Male'
                      : 'Unknown or not recorded'}
                </dd>
                <dt>Visibility</dt>
                <dd>{person.private ? 'Private record' : 'Shared with this tree’s viewers'}</dd>
              </dl>
              {canEdit && (
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => open({ section: 'identity' })}
                >
                  Edit settings
                </button>
              )}
            </>
          )}
        </section>
        {(Object.keys(personDetailSections) as PersonDetailSection[]).map((section) => {
          const definition = personDetailSections[section];
          const items = person[section] || [];
          const active = editing?.section === section;
          const original = active && editing.index !== undefined ? items[editing.index] : {};
          return (
            <section className="archive-profile" key={section} aria-labelledby={`${id}-${section}`}>
              <h3 id={`${id}-${section}`}>{definition.title}</h3>
              {!items.length && !active && <p>No {definition.title.toLowerCase()} recorded yet.</p>}
              <ul className="archive-detail-entries">
                {items.map((item, index) => (
                  <li key={index}>
                    <h4>{entryTitle(section, item)}</h4>
                    {item.private && <p className="archive-profile-meta">Private detail</p>}
                    <dl className="archive-detail-list">
                      {definition.fields.map((field) => {
                        const value = detailText(item, field.key);
                        if (!value) return null;
                        const href =
                          section === 'urls' && field.key === 'path'
                            ? safePersonUrl(value)
                            : undefined;
                        return (
                          <div className="archive-detail-pair" key={field.key}>
                            <dt>{field.label}</dt>
                            <dd>
                              {href ? (
                                <a href={href} target="_blank" rel="noreferrer noopener">
                                  {value}
                                </a>
                              ) : (
                                value
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                    {canEdit && (
                      <div className="archive-inline-actions">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => open({ section, index })}
                        >
                          Edit {definition.singular}
                        </button>
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => {
                            setRemoving({ section, index, expectedChange: person.change });
                            setMessage('');
                            setFailed(false);
                          }}
                        >
                          Remove {definition.singular}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {active ? (
                <form
                  key={`${section}-${editing.index ?? 'new'}`}
                  noValidate
                  aria-busy={busy}
                  onSubmit={save}
                >
                  <h4>
                    {editing.index === undefined ? 'Add' : 'Edit'} {definition.singular}
                  </h4>
                  <p>Existing citations, notes, dates and additional surnames are preserved.</p>
                  {definition.fields.map((field, index) => (
                    <div className="auth-field" key={field.key}>
                      <label htmlFor={`${id}-edit-${field.key}`}>{field.label}</label>
                      <input
                        id={`${id}-edit-${field.key}`}
                        name={field.key}
                        autoFocus={index === 0}
                        disabled={busy}
                        maxLength={detailFieldLimit(field.key)}
                        required={'required' in field && field.required}
                        defaultValue={detailText(original, field.key)}
                        aria-describedby={'hint' in field ? `${id}-hint-${field.key}` : undefined}
                      />
                      {'hint' in field && <p id={`${id}-hint-${field.key}`}>{field.hint}</p>}
                    </div>
                  ))}
                  <label className="archive-checkbox">
                    <input
                      type="checkbox"
                      name="private"
                      defaultChecked={original.private}
                      disabled={busy}
                    />
                    <span>Keep this detail private from viewers.</span>
                  </label>
                  <div className="archive-inline-actions">
                    <button type="submit" disabled={busy}>
                      {busy ? 'Saving…' : `Save ${definition.singular}`}
                    </button>
                    <button type="button" disabled={busy} onClick={discard}>
                      Discard changes
                    </button>
                  </div>
                </form>
              ) : (
                canEdit && (
                  <button type="button" disabled={locked} onClick={() => open({ section })}>
                    Add {definition.singular}
                  </button>
                )
              )}
            </section>
          );
        })}
      </div>
      {!removing && message && (
        <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this detail?"
        description="This removes the selected detail from this person. Other names, addresses, links, notes and genealogy records are preserved."
        confirmLabel="Remove detail"
        busy={busy}
        error={failed ? message : ''}
        onCancel={() => {
          if (!busy) {
            setRemoving(null);
            setMessage('');
          }
        }}
        onConfirm={() => {
          if (removing) void send({ ...removing, action: 'remove' }, 'Person detail removed.');
        }}
      />
    </section>
  );
}
