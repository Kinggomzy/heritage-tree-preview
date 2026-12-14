'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Pagination, paginate } from '@/components/Pagination';

type RecordItem = {
  handle?: string;
  gramps_id?: string;
  title?: string;
  description?: string;
  page?: string;
  name?: { value?: string };
};
const kinds = {
  event: {
    title: 'Events',
    lede: 'The moments that give a life its shape.',
    field: 'description',
    label: 'Event description',
    hint: 'For example, a wedding in Jaipur',
  },
  place: {
    title: 'Places',
    lede: 'The places your family called home.',
    field: 'name',
    label: 'Place name',
    hint: 'For example, Jaipur, Rajasthan, India',
  },
  source: {
    title: 'Sources',
    lede: 'Keep every discovery connected to its evidence.',
    field: 'title',
    label: 'Source title',
    hint: 'For example, Family register, 1920',
  },
  citation: {
    title: 'Citations',
    lede: 'A precise reference makes a story easier to follow.',
    field: 'page',
    label: 'Page or reference',
    hint: 'For example, page 42, entry 6',
  },
};
type Kind = keyof typeof kinds;
function labelOf(record: RecordItem) {
  return (
    record.title ||
    record.description ||
    record.name?.value ||
    record.page ||
    record.gramps_id ||
    'Untitled record'
  );
}
export default function RecordsPage() {
  const { treeId, type } = useParams<{ treeId: string; type: string }>();
  return Object.hasOwn(kinds, type) ? (
    <RecordCollection key={`${treeId}-${type}`} treeId={treeId} type={type as Kind} />
  ) : (
    <main className="workspace">
      <h1 className="workspace__title">Record type unavailable</h1>
      <Link href="/app/workspaces">Choose a tree</Link>
    </main>
  );
}
function RecordCollection({ treeId, type }: { treeId: string; type: Kind }) {
  const config = kinds[type];
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [sources, setSources] = useState<RecordItem[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [status, setStatus] = useState('Loading records…');
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sourcesReady, setSourcesReady] = useState(false);
  const [sourcesError, setSourcesError] = useState('');
  const [sourcesAttempt, setSourcesAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [page, setPage] = useState(1);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/records/${type}`;
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const response = await fetch(endpoint, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Unable to load records.');
      if (controller.signal.aborted) return;
      setRecords(data.records ?? []);
      setCanEdit(data.capabilities?.edit === true);
      setLoaded(true);
      setStatus('');
    })().catch((reason) => {
      if (!controller.signal.aborted) {
        setLoadFailed(true);
        setStatus(reason instanceof Error ? reason.message : 'Unable to load records.');
      }
    });
    return () => controller.abort();
  }, [endpoint, attempt]);
  useEffect(() => {
    if (!canEdit || type !== 'citation') return;
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}/records/source`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load sources.');
        if (!controller.signal.aborted) {
          setSources(data.records || []);
          setSourcesReady(true);
          setSourcesError('');
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setSourcesError(reason instanceof Error ? reason.message : 'Unable to load sources.');
      });
    return () => controller.abort();
  }, [treeId, type, canEdit, sourcesAttempt]);
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !canEdit || !loaded) return;
    const data = new FormData(event.currentTarget);
    const value = String(data.get('value') ?? '').trim();
    if (!value) {
      setFieldError(`Enter ${config.label.toLowerCase()}.`);
      inputRef.current?.focus();
      return;
    }
    const source = String(data.get('source') ?? '');
    if (type === 'citation' && (!source || !sourcesReady)) {
      setFieldError('Choose a source for this citation.');
      return;
    }
    const record =
      type === 'place'
        ? { title: value, name: { value } }
        : type === 'source'
          ? {
              title: value,
              author: String(data.get('author') ?? '').trim(),
              pubinfo: String(data.get('pubinfo') ?? '').trim(),
            }
          : type === 'event'
            ? { description: value, type: String(data.get('eventType') ?? '').trim() || 'Custom' }
            : { page: value, source_handle: source };
    submitting.current = true;
    setSaving(true);
    setFieldError('');
    setStatus('Adding record…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
      const result = await response.json();
      if (!response.ok || !result.record)
        throw new Error(result.error ?? 'Unable to add this record.');
      setRecords((items) => [result.record, ...items]);
      formRef.current?.reset();
      setStatus('Record added.');
    } catch (reason) {
      setStatus(reason instanceof Error ? reason.message : 'Unable to add this record.');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{config.title}</span>
      </nav>
      <h1 className="workspace__title">{config.title}</h1>
      <p className="workspace__lede">{config.lede}</p>
      {loadFailed && (
        <div>
          <p role="alert">{status}</p>
          <button
            type="button"
            onClick={() => {
              setLoadFailed(false);
              setLoaded(false);
              setCanEdit(false);
              setSourcesReady(false);
              setStatus('Loading records…');
              setAttempt((value) => value + 1);
            }}
          >
            Try loading records again
          </button>
        </div>
      )}
      <div className="archive-record-layout">
        <section aria-label={`${config.title} list`}>
          <p className="archive-result-count">
            {loaded
              ? `${records.length} records in this tree`
              : loadFailed
                ? 'Collection unavailable'
                : 'Opening the collection…'}
          </p>
          {loaded && records.length === 0 && (
            <div className="archive-empty" data-glow>
              <h2>No records yet</h2>
              <p>
                {canEdit
                  ? 'Add the first record using the form.'
                  : 'Records shared with you will appear here.'}
              </p>
            </div>
          )}
          <ul className="archive-person-list">
            {paginate(records, page, 24).items.map((record, index) => (
              <li className="archive-evidence-record" key={record.handle ?? index}>
                <span className="archive-person-avatar" aria-hidden="true">
                  <Icon name="doc" size={20} />
                </span>
                <div>
                  <strong>
                    {record.handle ? (
                      <Link href={`${base}/records/${type}/${encodeURIComponent(record.handle)}`}>
                        {labelOf(record)}
                      </Link>
                    ) : (
                      labelOf(record)
                    )}
                  </strong>
                  <small>{record.gramps_id || config.title}</small>
                </div>
              </li>
            ))}
          </ul>
          <Pagination {...paginate(records, page, 24)} onPage={setPage} label="Records pages" />
        </section>
        {canEdit && (
          <aside className="archive-profile archive-person-create">
            <h2>Add {type === 'event' ? 'an event' : `a ${type}`}</h2>
            <form ref={formRef} noValidate onSubmit={create}>
              <label htmlFor="record-value">{config.label}</label>
              <input
                ref={inputRef}
                id="record-value"
                name="value"
                disabled={saving}
                maxLength={500}
                aria-invalid={Boolean(fieldError)}
                aria-describedby="record-field-help"
              />
              <p id="record-field-help">{fieldError || config.hint}</p>
              {type === 'source' && (
                <>
                  <label htmlFor="record-author">Author (optional)</label>
                  <input id="record-author" name="author" maxLength={500} disabled={saving} />
                  <label htmlFor="record-publication">Publication details (optional)</label>
                  <input
                    id="record-publication"
                    name="pubinfo"
                    maxLength={1000}
                    disabled={saving}
                  />
                </>
              )}
              {type === 'event' && (
                <>
                  <label htmlFor="event-type">Event type</label>
                  <input
                    id="event-type"
                    name="eventType"
                    disabled={saving}
                    placeholder="For example, Birth or Marriage"
                    maxLength={100}
                  />
                </>
              )}
              {type === 'citation' && (
                <>
                  <label htmlFor="citation-source">Source</label>
                  <select
                    id="citation-source"
                    name="source"
                    defaultValue=""
                    disabled={saving || !sourcesReady}
                  >
                    <option value="">Choose a source</option>
                    {sources.map((source) => (
                      <option value={source.handle} key={source.handle}>
                        {labelOf(source)}
                      </option>
                    ))}
                  </select>
                  {sourcesError ? (
                    <div>
                      <p role="alert">{sourcesError}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSourcesError('');
                          setSourcesReady(false);
                          setSourcesAttempt((value) => value + 1);
                        }}
                      >
                        Retry source choices
                      </button>
                    </div>
                  ) : !sourcesReady ? (
                    <p role="status">Loading source choices…</p>
                  ) : null}
                  {sourcesReady && !sources.length && (
                    <p>
                      <Link href={`${base}/records/source`}>
                        Add a source before creating a citation
                      </Link>
                    </p>
                  )}
                </>
              )}
              <button
                type="submit"
                disabled={saving || (type === 'citation' && (!sourcesReady || !sources.length))}
              >
                {saving ? 'Adding…' : 'Add record'}
              </button>
            </form>
          </aside>
        )}
      </div>
      <p className="archive-form-status" role="status" aria-live="polite">
        {!loadFailed ? status : ''}
      </p>
    </main>
  );
}
