'use client';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import { GenealogyDateFields } from './GenealogyDateFields';
import { dateFromForm, dateLabel, type GenealogyDate } from '@/lib/gramps/dates';
import { placeName, type PlaceRecord, type PlaceSection } from '@/lib/gramps/place-details';

type Selection = {
  section: PlaceSection;
  index?: number;
  change?: number;
  version: string;
  label: string;
};
export function PlaceDetails({
  treeId,
  handle,
  place,
  version,
  canEdit,
  disabled,
  onSaved,
  onReload,
}: {
  treeId: string;
  handle: string;
  place: PlaceRecord;
  version: string;
  canEdit: boolean;
  disabled: boolean;
  onSaved: (value: PlaceRecord, version: string) => void;
  onReload: () => void;
}) {
  const id = useId();
  const [editing, setEditing] = useState<Selection>();
  const [removing, setRemoving] = useState<Selection>();
  const [reloadReview, setReloadReview] = useState(false);
  const [places, setPlaces] = useState<PlaceRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [invalid, setInvalid] = useState('');
  const submitting = useRef(false);
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/records/place`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Place names could not be loaded.');
        if (!controller.signal.aborted) {
          setPlaces(data.records || []);
          setLoaded(true);
          setLoadError('');
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setLoadError(
            reason instanceof Error ? reason.message : 'Place names could not be loaded.',
          );
      });
    return () => controller.abort();
  }, [endpoint, attempt]);
  const locked = disabled || busy;
  const choose = (section: PlaceSection, index?: number, label = ''): Selection => ({
    section,
    index,
    label,
    change: place.change,
    version,
  });
  function open(section: PlaceSection, index?: number) {
    setEditing(choose(section, index));
    setMessage('');
    setFailed(false);
    setInvalid('');
  }
  async function send(
    selected: Selection,
    values: Record<string, unknown>,
    action: 'save' | 'remove',
  ) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    setFailed(false);
    try {
      const response = await fetch(`${endpoint}/${encodeURIComponent(handle)}/place-details`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          section: selected.section,
          index: selected.index,
          expectedChange: selected.change,
          expectedVersion: selected.version,
          ...values,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.record || !data.recordVersion)
        throw new Error(data.error || 'These place details could not be saved.');
      onSaved(data.record, data.recordVersion);
      setEditing(undefined);
      setRemoving(undefined);
      setMessage(
        action === 'remove'
          ? 'Place detail removed. Other records are preserved.'
          : 'Place details saved.',
      );
    } catch (reason) {
      setFailed(true);
      setMessage(
        reason instanceof Error
          ? reason.message
          : 'Connection lost. Reload the place before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || locked) return;
    const form = new FormData(event.currentTarget);
    const value = String(form.get('value') || '').trim(),
      ref = String(form.get('ref') || '');
    const field =
      editing.section === 'alt_names' && (!value || value.length > 500)
        ? 'value'
        : editing.section === 'placeref_list' && !ref
          ? 'ref'
          : '';
    if (field) {
      setInvalid(field);
      setFailed(true);
      setMessage(
        field === 'value'
          ? 'Enter a historical name up to 500 characters.'
          : 'Choose a parent place.',
      );
      (event.currentTarget.elements.namedItem(field) as HTMLElement | null)?.focus();
      return;
    }
    setInvalid('');
    try {
      const date = dateFromForm(form);
      if (editing.section === 'name' && !date)
        throw new Error(
          'Choose Change this date to edit the primary name period, or discard this form.',
        );
      void send(
        editing,
        { value, ref, lang: String(form.get('lang') || ''), ...(date ? { date } : {}) },
        'save',
      );
    } catch (reason) {
      setFailed(true);
      setMessage(reason instanceof Error ? reason.message : 'Enter a valid date.');
    }
  }
  const labelFor = (ref?: string) => {
    const item = places.find((item) => item.handle === ref);
    return item ? placeName(item) : 'Recorded parent place';
  };
  function formFor(section: PlaceSection, index?: number) {
    if (!editing || editing.section !== section || editing.index !== index) return null;
    const item =
      section === 'name'
        ? place.name
        : section === 'alt_names'
          ? place.alt_names?.[index ?? -1]
          : place.placeref_list?.[index ?? -1];
    return (
      <form
        key={`${section}-${index}-${editing.version}`}
        noValidate
        aria-busy={busy}
        onSubmit={save}
      >
        <fieldset disabled={locked} className="place-detail-fields">
          <legend>
            {section === 'name'
              ? 'Primary name period'
              : section === 'alt_names'
                ? 'Historical name'
                : 'Parent place connection'}
          </legend>
          {section === 'alt_names' && (
            <>
              <div className="auth-field">
                <label htmlFor={`${id}-value`}>Historical or alternate name</label>
                <input
                  id={`${id}-value`}
                  name="value"
                  defaultValue={typeof item?.value === 'string' ? item.value : ''}
                  maxLength={500}
                  required
                  aria-invalid={invalid === 'value'}
                  aria-describedby={invalid === 'value' ? `${id}-message` : undefined}
                />
              </div>
              <div className="auth-field">
                <label htmlFor={`${id}-lang`}>Name language (optional)</label>
                <input
                  id={`${id}-lang`}
                  name="lang"
                  defaultValue={typeof item?.lang === 'string' ? item.lang : ''}
                  maxLength={100}
                  aria-describedby={`${id}-language-help`}
                />
                <p id={`${id}-language-help`}>
                  For example, en for English or hi for Hindi. Keep the original spelling.
                </p>
              </div>
            </>
          )}
          {section === 'placeref_list' && (
            <div className="auth-field">
              <label htmlFor={`${id}-parent`}>Contained in</label>
              <select
                id={`${id}-parent`}
                name="ref"
                required
                defaultValue={typeof item?.ref === 'string' ? item.ref : ''}
                disabled={locked || !loaded}
                aria-invalid={invalid === 'ref'}
                aria-describedby={invalid === 'ref' ? `${id}-message` : `${id}-parent-help`}
              >
                <option value="">Choose a parent place</option>
                {typeof item?.ref === 'string' &&
                  !places.some((place) => place.handle === item.ref) && (
                    <option value={item.ref}>Recorded parent unavailable</option>
                  )}
                {places
                  .filter((place) => place.handle && place.handle !== handle)
                  .map((place) => (
                    <option key={place.handle} value={place.handle}>
                      {typeof place.title === 'string' && place.title
                        ? place.title
                        : placeName(place)}
                    </option>
                  ))}
              </select>
              <p id={`${id}-parent-help`}>
                Choose the enclosing place, such as a state for a city. Circular connections are not
                allowed.
              </p>
            </div>
          )}
          <p>
            {section === 'placeref_list'
              ? 'Optionally record when this place belonged to its parent. Existing dates stay unchanged unless selected.'
              : 'Optionally record when this name was used. Existing dates stay unchanged unless selected.'}
          </p>
          <GenealogyDateFields date={item?.date as GenealogyDate | undefined} disabled={locked} />
        </fieldset>
        <div className="archive-inline-actions">
          <button type="submit" disabled={locked || (section === 'placeref_list' && !loaded)}>
            {busy ? 'Saving…' : 'Save place details'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setEditing(undefined);
              setMessage('Changes discarded.');
              setFailed(false);
              setInvalid('');
            }}
          >
            Discard changes
          </button>
        </div>
      </form>
    );
  }
  return (
    <section className="archive-tool-section" aria-labelledby={`${id}-title`}>
      <div className="archive-section-heading">
        <h2 id={`${id}-title`}>Places change over time</h2>
        <p>Preserve historical names and the places that contained this one.</p>
      </div>
      {loadError && (
        <div role="alert">
          <p>{loadError}</p>
          <button type="button" disabled={busy} onClick={() => setAttempt((v) => v + 1)}>
            Reload place names
          </button>
        </div>
      )}
      <div className="archive-person-details">
        {!loaded && !loadError && <p role="status">Opening parent place names…</p>}
        <section className="archive-profile">
          <h3>Primary name period</h3>
          <p>
            {place.name?.value || 'Recorded name'} · {dateLabel(place.name?.date)}
          </p>
          {formFor('name')}
          {canEdit && !editing && (
            <button type="button" disabled={locked || !version} onClick={() => open('name')}>
              Edit name period
            </button>
          )}
        </section>
        <section className="archive-profile">
          <h3>Historical and alternate names</h3>
          {!place.alt_names?.length && <p>No other names recorded yet.</p>}
          <ul className="archive-detail-entries">
            {(place.alt_names || []).map((name, index) => (
              <li key={index}>
                <h4>{name.value || 'Recorded name'}</h4>
                <p>
                  {name.lang ? `Language: ${name.lang} · ` : ''}
                  {dateLabel(name.date)}
                </p>
                {formFor('alt_names', index)}
                {canEdit && !editing && (
                  <div className="archive-inline-actions">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => open('alt_names', index)}
                    >
                      Edit name
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        setRemoving(choose('alt_names', index, name.value || 'this name'));
                        setMessage('');
                        setFailed(false);
                      }}
                    >
                      Remove name
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {formFor('alt_names')}
          {canEdit && !editing && (
            <button type="button" disabled={locked || !version} onClick={() => open('alt_names')}>
              Add historical name
            </button>
          )}
        </section>
        <section className="archive-profile">
          <h3>Parent places</h3>
          <p>More than one parent can be recorded when boundaries changed over time.</p>
          {!place.placeref_list?.length && <p>No parent places recorded yet.</p>}
          <ul className="archive-detail-entries">
            {(place.placeref_list || []).map((parent, index) => (
              <li key={`${parent.ref}-${index}`}>
                {parent.ref ? (
                  <Link
                    href={`/app/tree/${encodeURIComponent(treeId)}/records/place/${encodeURIComponent(parent.ref)}`}
                  >
                    {labelFor(parent.ref)}
                  </Link>
                ) : (
                  <span>Parent place unavailable</span>
                )}
                <p>{dateLabel(parent.date)}</p>
                {formFor('placeref_list', index)}
                {canEdit && !editing && (
                  <div className="archive-inline-actions">
                    <button
                      type="button"
                      disabled={locked || !loaded}
                      onClick={() => open('placeref_list', index)}
                    >
                      Edit connection
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        setRemoving(choose('placeref_list', index, labelFor(parent.ref)));
                        setMessage('');
                        setFailed(false);
                      }}
                    >
                      Detach parent
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {formFor('placeref_list')}
          {canEdit && !editing && (
            <button
              type="button"
              disabled={locked || !loaded || !version}
              onClick={() => open('placeref_list')}
            >
              Link parent place
            </button>
          )}
        </section>
      </div>
      <p id={`${id}-message`} className="archive-form-status" role={failed ? 'alert' : 'status'}>
        {message}
      </p>
      {failed && !removing && (
        <button type="button" disabled={locked} onClick={() => setReloadReview(true)}>
          Reload latest place
        </button>
      )}
      <ConfirmDialog
        open={reloadReview}
        title="Reload the latest place?"
        description="Discard unsaved place details and load the current names, hierarchy and dates. Review the latest values before editing again."
        confirmLabel="Reload place"
        busyLabel="Reloading…"
        onCancel={() => setReloadReview(false)}
        onConfirm={() => {
          setReloadReview(false);
          setEditing(undefined);
          setRemoving(undefined);
          setMessage('');
          setFailed(false);
          onReload();
        }}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        title={
          removing?.section === 'alt_names'
            ? 'Remove this historical name?'
            : 'Detach this parent place?'
        }
        description={
          removing?.section === 'alt_names'
            ? `Remove “${removing.label}” from this place? Its period and language will also be removed. Other names and records are preserved.`
            : `Detach “${removing?.label}” from this place? This removes only the connection and its period. Both place records are preserved.`
        }
        confirmLabel={removing?.section === 'alt_names' ? 'Remove name' : 'Detach parent'}
        busy={busy}
        error={failed ? message : ''}
        onCancel={() => setRemoving(undefined)}
        onConfirm={() => {
          if (removing) void send(removing, {}, 'remove');
        }}
      />
    </section>
  );
}
