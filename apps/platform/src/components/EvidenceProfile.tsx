'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { GenealogyDateFields } from './GenealogyDateFields';
import { RecordEvidenceLinks } from './RecordEvidenceLinks';
import { PlaceDetails } from './PlaceDetails';
import { dateFromForm, dateLabel, type GenealogyDate } from '@/lib/gramps/dates';
import {
  evidenceFields,
  evidenceLabel,
  evidenceLabels,
  evidenceText,
  type EvidenceKind,
} from '@/lib/gramps/evidence';

type Evidence = Record<string, unknown> & {
  handle?: string;
  change?: number;
  date?: GenealogyDate;
  private?: boolean;
};
export function EvidenceProfile({
  treeId,
  type,
  handle,
}: {
  treeId: string;
  type: string;
  handle: string;
}) {
  const kind = type as EvidenceKind;
  const [record, setRecord] = useState<Evidence | null>(null);
  const [recordVersion, setRecordVersion] = useState('');
  const openedVersion = useRef('');
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [choices, setChoices] = useState<Evidence[]>([]);
  const [choicesLoaded, setChoicesLoaded] = useState(false);
  const [choicesError, setChoicesError] = useState('');
  const [choicesAttempt, setChoicesAttempt] = useState(0);
  const submitting = useRef(false);
  const openedChange = useRef<number | undefined>(undefined);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/records/${encodeURIComponent(type)}/${encodeURIComponent(handle)}`;
  const needsChoices = type === 'event' || type === 'citation';
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.record)
          throw new Error(result.error ?? 'Unable to load this record.');
        if (!controller.signal.aborted) {
          setRecord(result.record);
          setRecordVersion(result.recordVersion || '');
          setCanEdit(result.capabilities?.edit === true);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load this record.');
      });
    return () => controller.abort();
  }, [endpoint, attempt]);
  useEffect(() => {
    if (!canEdit || !needsChoices) return;
    const controller = new AbortController();
    const choiceType = type === 'event' ? 'place' : 'source';
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/records/${choiceType}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? 'Unable to load linked records.');
        if (!controller.signal.aborted) {
          setChoices(result.records || []);
          setChoicesLoaded(true);
          setChoicesError('');
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setChoicesError(
            reason instanceof Error ? reason.message : 'Unable to load linked records.',
          );
      });
    return () => controller.abort();
  }, [treeId, type, canEdit, needsChoices, choicesAttempt]);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !record || !event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    const fields: Record<string, unknown> = { private: form.get('private') === 'on' };
    for (const field of evidenceFields[kind]) fields[field.key] = String(form.get(field.key) || '');
    if (type === 'event') fields.place = String(form.get('place') || '');
    if (type === 'citation') {
      fields.source_handle = String(form.get('source_handle') || '');
      fields.confidence = Number(form.get('confidence'));
    }
    let date: GenealogyDate | undefined;
    try {
      if (type === 'event' || type === 'citation') date = dateFromForm(form);
    } catch (reason) {
      setFailed(true);
      setStatus(reason instanceof Error ? reason.message : 'Check the recorded date.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setFailed(false);
    setStatus('');
    try {
      const response = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          value: String(form.get('value') || ''),
          fields,
          date,
          expectedChange: openedChange.current,
          expectedVersion: openedVersion.current,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.record)
        throw new Error(result.error ?? 'Unable to save this record.');
      setRecord(result.record);
      setRecordVersion(result.recordVersion || '');
      setEditing(false);
      setStatus('Record saved.');
    } catch (reason) {
      setFailed(true);
      setStatus(
        reason instanceof Error
          ? reason.message
          : 'Connection lost. Check this record before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const linkedKey = type === 'event' ? 'place' : 'source_handle';
  const linkedRef =
    record && typeof record[linkedKey] === 'string' ? String(record[linkedKey]) : '';
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <Link href={`${base}/records/${type}`}>Record collection</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Details</span>
      </nav>
      {error ? (
        <section className="archive-empty" data-glow>
          <h1>Record unavailable</h1>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : !record ? (
        <p className="archive-profile-loading" role="status">
          Opening record...
        </p>
      ) : (
        <>
          <header className="archive-profile-header">
            <span className="archive-profile-monogram" aria-hidden="true">
              &#8801;
            </span>
            <div>
              <h1>{evidenceLabel(record, type) || 'Untitled record'}</h1>
              {canEdit && (
                <p>
                  <Link
                    href={`${base}/history?class=${{ event: 'Event', place: 'Place', source: 'Source', citation: 'Citation' }[kind]}&handle=${encodeURIComponent(handle)}`}
                  >
                    View this record’s history
                  </Link>
                </p>
              )}
              <p className="archive-profile-meta">
                {typeof record.gramps_id === 'string' ? record.gramps_id : 'Family archive'}
                {record.private ? ' - Private record' : ''}
              </p>
            </div>
          </header>
          <section className="archive-profile archive-tool-section">
            <div className="archive-section-heading">
              <h2>Recorded details</h2>
            </div>
            {editing ? (
              <form noValidate aria-busy={busy} onSubmit={save}>
                <div className="auth-field">
                  <label htmlFor="evidence-value">{evidenceLabels[kind]}</label>
                  <input
                    autoFocus
                    id="evidence-value"
                    name="value"
                    required
                    maxLength={500}
                    defaultValue={evidenceLabel(record, type)}
                    disabled={busy}
                  />
                </div>
                {evidenceFields[kind].map((field) => (
                  <div className="auth-field" key={field.key}>
                    <label htmlFor={`evidence-${field.key}`}>{field.label}</label>
                    <input
                      id={`evidence-${field.key}`}
                      name={field.key}
                      maxLength={2000}
                      defaultValue={evidenceText(record, field.key)}
                      disabled={busy}
                    />
                  </div>
                ))}
                {needsChoices && (
                  <div className="auth-field">
                    <label htmlFor="evidence-link">
                      {type === 'event' ? 'Event place' : 'Source'}
                    </label>
                    <select
                      id="evidence-link"
                      name={linkedKey}
                      required={type === 'citation'}
                      defaultValue={linkedRef}
                      disabled={busy || !choicesLoaded}
                    >
                      <option value="">
                        {type === 'event' ? 'No place recorded' : 'Choose a source'}
                      </option>
                      {linkedRef && !choices.some((choice) => choice.handle === linkedRef) && (
                        <option value={linkedRef}>Current linked record</option>
                      )}
                      {choices.map((choice) => (
                        <option key={choice.handle} value={choice.handle}>
                          {evidenceLabel(choice, type === 'event' ? 'place' : 'source') ||
                            String(choice.gramps_id || 'Untitled record')}
                        </option>
                      ))}
                    </select>
                    {!choicesLoaded && !choicesError && (
                      <p role="status">Loading linked records...</p>
                    )}
                    {choicesError && (
                      <>
                        <p role="alert">{choicesError}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setChoicesError('');
                            setChoicesAttempt((value) => value + 1);
                          }}
                        >
                          Reload choices
                        </button>
                      </>
                    )}
                  </div>
                )}
                {type === 'citation' && (
                  <div className="auth-field">
                    <label htmlFor="evidence-confidence">Confidence in this citation</label>
                    <select
                      id="evidence-confidence"
                      name="confidence"
                      defaultValue={typeof record.confidence === 'number' ? record.confidence : 2}
                      disabled={busy}
                    >
                      {['Very low', 'Low', 'Normal', 'High', 'Very high'].map((label, index) => (
                        <option key={label} value={index}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {(type === 'event' || type === 'citation') && (
                  <GenealogyDateFields date={record.date} disabled={busy} />
                )}
                <label className="archive-checkbox">
                  <input
                    type="checkbox"
                    name="private"
                    defaultChecked={record.private}
                    disabled={busy}
                  />
                  <span>Keep this record private from viewers.</span>
                </label>
                <div className="archive-inline-actions">
                  <button type="submit" disabled={busy || (needsChoices && !choicesLoaded)}>
                    {busy ? 'Saving...' : 'Save changes'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditing(false);
                      setFailed(false);
                      setStatus('Changes discarded.');
                    }}
                  >
                    Discard changes
                  </button>
                </div>
              </form>
            ) : (
              <>
                <dl className="archive-detail-list">
                  <dt>{evidenceLabels[kind]}</dt>
                  <dd>{evidenceLabel(record, type) || 'Not recorded'}</dd>
                  {evidenceFields[kind].map((field) => (
                    <div className="archive-detail-pair" key={field.key}>
                      <dt>{field.label}</dt>
                      <dd>{evidenceText(record, field.key) || 'Not recorded'}</dd>
                    </div>
                  ))}
                  {(type === 'event' || type === 'citation') && (
                    <>
                      <dt>Date</dt>
                      <dd>{dateLabel(record.date)}</dd>
                    </>
                  )}
                  {type === 'citation' && (
                    <>
                      <dt>Confidence</dt>
                      <dd>
                        {['Very low', 'Low', 'Normal', 'High', 'Very high'][
                          Number(record.confidence)
                        ] || 'Not recorded'}
                      </dd>
                    </>
                  )}
                  {needsChoices && (
                    <>
                      <dt>{type === 'event' ? 'Place' : 'Source'}</dt>
                      <dd>
                        {linkedRef ? (
                          <Link
                            href={`${base}/records/${type === 'event' ? 'place' : 'source'}/${encodeURIComponent(linkedRef)}`}
                          >
                            Open linked {type === 'event' ? 'place' : 'source'}
                          </Link>
                        ) : (
                          'Not recorded'
                        )}
                      </dd>
                    </>
                  )}
                </dl>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      openedChange.current = record.change;
                      openedVersion.current = recordVersion;
                      setEditing(true);
                      setStatus('');
                      setFailed(false);
                    }}
                  >
                    Edit record details
                  </button>
                )}
              </>
            )}
            {status && (
              <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
                {status}
              </p>
            )}
          </section>
          {type === 'place' && (
            <PlaceDetails
              treeId={treeId}
              handle={handle}
              place={record}
              version={recordVersion}
              canEdit={canEdit}
              disabled={editing || busy}
              onReload={() => {
                setRecord(null);
                setRecordVersion('');
                setError('');
                setAttempt((value) => value + 1);
              }}
              onSaved={(value, version) => {
                setRecord(value);
                setRecordVersion(version);
              }}
            />
          )}
          {type === 'event' && (
            <RecordEvidenceLinks
              treeId={treeId}
              kind="event"
              handle={handle}
              change={record.change}
              onSaved={setRecord}
            />
          )}
        </>
      )}
    </main>
  );
}
