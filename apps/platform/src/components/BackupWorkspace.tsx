'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import type { BackupAction, BackupSummary, StoredBackup } from '@/lib/gramps/backup-jobs';

type Job = {
  state: 'processing' | 'complete';
  ticket: string;
  backup?: StoredBackup;
  summary?: BackupSummary;
};
function date(value: string | null) {
  const parsed = value ? new Date(value) : null;
  return parsed && Number.isFinite(parsed.getTime())
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed)
    : 'Date unavailable';
}
function Changes({ summary, preview = false }: { summary: BackupSummary; preview?: boolean }) {
  const columns = [
    ['to_add', 'Add'],
    ['to_update', 'Replace'],
    ['to_delete', 'Delete'],
    ['unchanged', 'Unchanged'],
  ] as const;
  const types = [
    ...new Set(Object.values(summary.changes).flatMap((counts) => Object.keys(counts))),
  ];
  return (
    <>
      <div
        className="backup-changes"
        role="region"
        aria-label="Scrollable restore change counts"
        tabIndex={0}
      >
        <table>
          <caption>Changes reported by Gramps</caption>
          <thead>
            <tr>
              <th scope="col">Record type</th>
              {columns.map(([key, label]) => (
                <th scope="col" key={key}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!types.length && (
              <tr>
                <td colSpan={5}>No record changes reported.</td>
              </tr>
            )}
            {types.map((type) => (
              <tr key={type}>
                <th scope="row">{type}</th>
                {columns.map(([key]) => (
                  <td key={key}>{summary.changes[key]?.[type] ?? 0}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {summary.settingsChanged && (
        <p>
          {preview
            ? 'Gramps tree settings differ and will be replaced if you proceed.'
            : 'Gramps tree settings were restored.'}
        </p>
      )}
      {summary.missingMedia > 0 && (
        <p className="backup-warning">
          {summary.missingMedia} media references have no matching files on this server. The archive
          does not contain the media files.
        </p>
      )}
      {summary.searchIndexPending && (
        <p>The restore is complete. Search results may take a little longer to update.</p>
      )}
    </>
  );
}

export function BackupWorkspace({ treeId }: { treeId: string }) {
  const [authorized, setAuthorized] = useState(false);
  const [backups, setBackups] = useState<StoredBackup[]>([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState('');
  const [source, setSource] = useState<'stored' | 'upload'>('stored');
  const [upload, setUpload] = useState<File | null>(null);
  const [settings, setSettings] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [preview, setPreview] = useState<Job | null>(null);
  const [completed, setCompleted] = useState<BackupSummary | null>(null);
  const [dialog, setDialog] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [action, setAction] = useState<BackupAction>('create');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const requestBusy = useRef(false);
  const requestController = useRef<AbortController | null>(null);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/backups`;
  const pending = loading || busy || job?.state === 'processing';
  const ticket = job?.state === 'processing' ? job.ticket : '';
  function resetPreview() {
    setPreview(null);
    setAcknowledged(false);
    setError('');
    setStatus('Preview the selected archive and options before restoring.');
  }
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Unable to load backups.');
        setBackups(body.backups ?? []);
        setAuthorized(true);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setAuthorized(false);
          setBackups([]);
          setError(
            reason instanceof Error && !(reason instanceof TypeError)
              ? reason.message
              : 'Unable to load backups. Please try again.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      requestController.current?.abort();
    };
  }, [endpoint, reload]);
  useEffect(() => {
    if (!ticket) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let polls = 0;
    async function poll() {
      try {
        const response = await fetch(`${endpoint}/job?ticket=${encodeURIComponent(ticket)}`, {
          signal: controller.signal,
        });
        const body = await response.json();
        if (!response.ok || !body.job) {
          if (response.status === 422) {
            setJob(null);
            setStatus('The operation did not complete. Review the error before retrying.');
          }
          throw new Error(body.error || 'Unable to check this operation.');
        }
        const next = body.job as Job;
        if (next.state === 'processing') {
          if (++polls >= 45) {
            setWaiting(true);
            setBusy(false);
            setStatus(
              'Gramps is still processing. Check again to continue following this operation.',
            );
            return;
          }
          timer = setTimeout(() => void poll(), 2000);
          return;
        }
        setJob(next);
        setBusy(false);
        setWaiting(false);
        if (action === 'create' && next.backup) {
          const archive = next.backup;
          setBackups((items) => [archive, ...items.filter((item) => item.id !== archive.id)]);
          setStatus('Backup created and stored. It is ready to download.');
        } else if (action === 'preview') {
          setPreview(next);
          setStatus('Restore preview ready. Review the changes before confirming.');
        } else {
          setCompleted(next.summary ?? null);
          setPreview(null);
          setAcknowledged(false);
          setStatus('Restore completed. Review the result before editing this tree.');
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setBusy(false);
          setWaiting(true);
          setError(
            reason instanceof Error &&
              !(reason instanceof TypeError) &&
              !(reason instanceof SyntaxError)
              ? reason.message
              : 'Unable to check the job. The server may still be processing it.',
          );
        }
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [ticket, endpoint, action, pollAttempt]);
  async function run(nextAction: BackupAction) {
    if (requestBusy.current || pending) return;
    if (nextAction !== 'create' && (source === 'stored' ? !selected : !upload)) {
      setError('Choose a restorable archive first.');
      return;
    }
    if (nextAction === 'restore' && (!preview || !acknowledged)) return;
    requestBusy.current = true;
    setBusy(true);
    setWaiting(false);
    setError('');
    setAction(nextAction);
    setJob(null);
    setStatus(
      nextAction === 'create'
        ? 'Starting your backup…'
        : nextAction === 'preview'
          ? 'Preparing a restore preview…'
          : 'Starting the confirmed restore…',
    );
    const controller = new AbortController();
    requestController.current = controller;
    try {
      let response: Response;
      if (nextAction !== 'create' && source === 'upload') {
        const form = new FormData();
        form.set('file', upload!);
        form.set('dryRun', String(nextAction === 'preview'));
        form.set('includeTreeSettings', String(settings));
        form.set('confirmed', String(acknowledged));
        if (preview) form.set('previewTicket', preview.ticket);
        response = await fetch(`${endpoint}/upload`, {
          method: 'POST',
          body: form,
          signal: controller.signal,
        });
      } else
        response = await fetch(endpoint, {
          method: nextAction === 'create' ? 'POST' : 'PATCH',
          ...(nextAction === 'create'
            ? {}
            : {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  backupId: selected,
                  dryRun: nextAction === 'preview',
                  includeTreeSettings: settings,
                  includeUsers: false,
                  confirmed: acknowledged,
                  previewTicket: preview?.ticket,
                }),
              }),
          signal: controller.signal,
        });
      const body = await response.json();
      if (!response.ok || !body.job)
        throw new Error(body.error || 'The backup operation could not be started.');
      const next = body.job as Job;
      setJob(next);
      setDialog(false);
      if (next.state === 'processing')
        setStatus(
          nextAction === 'create'
            ? 'Gramps is creating your backup…'
            : nextAction === 'preview'
              ? 'Gramps is comparing this archive with the tree…'
              : 'Gramps is restoring this tree…',
        );
      else {
        setBusy(false);
        if (nextAction === 'create' && next.backup) {
          const archive = next.backup;
          setBackups((items) => [archive, ...items.filter((item) => item.id !== archive.id)]);
          setStatus('Backup created and stored.');
        } else if (nextAction === 'preview') {
          setPreview(next);
          setStatus('Restore preview ready. Review the changes before confirming.');
        } else {
          setCompleted(next.summary ?? null);
          setPreview(null);
          setAcknowledged(false);
          setStatus('Restore completed.');
        }
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        setBusy(false);
        setError(
          reason instanceof Error &&
            !(reason instanceof TypeError) &&
            !(reason instanceof SyntaxError)
            ? reason.message
            : 'Unable to confirm the request. Check the tree before retrying a restore.',
        );
        setStatus('The request was not confirmed. Your selections are still here.');
      }
    } finally {
      requestBusy.current = false;
    }
  }
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Backups</span>
      </nav>
      <h1 className="workspace__title">
        Keep a way
        <br />
        <em>back to your story.</em>
      </h1>
      <p className="workspace__lede">
        Create a stored recovery point or compare a backup with this tree before restoring it. Keep
        copies of media files separately.
      </p>
      <section className="archive-profile transfer-status" aria-busy={pending}>
        <p role="status">
          {loading
            ? 'Loading stored backups…'
            : status || 'Backups are managed by the tree owner and administrators.'}
        </p>
        {error && <p role="alert">{error}</p>}
        {waiting && ticket && (
          <>
            <button
              type="button"
              onClick={() => {
                setError('');
                setWaiting(false);
                setBusy(true);
                setPollAttempt((value) => value + 1);
              }}
            >
              Check operation again
            </button>
            <p>
              The server job can continue after you leave. Check the tree before repeating a
              restore.
            </p>
          </>
        )}
      </section>
      <section className="archive-tool-section" aria-labelledby="stored-backups-title">
        <div className="archive-section-heading">
          <h2 id="stored-backups-title">Stored recovery points</h2>
          <div className="archive-inline-actions">
            <button
              type="button"
              disabled={pending || !authorized}
              onClick={() => void run('create')}
            >
              Create backup
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setLoading(true);
                setError('');
                setReload((value) => value + 1);
              }}
            >
              Refresh list
            </button>
          </div>
        </div>
        {!loading && !backups.length && !error ? (
          <div className="archive-empty" data-glow>
            <h3>Create your first recovery point</h3>
            <p>A stored backup gives you a point to compare with your tree later.</p>
          </div>
        ) : (
          <ul className="backup-list">
            {backups.map((archive) => (
              <li className="archive-profile" key={archive.id}>
                <div>
                  <h3>{date(archive.created)}</h3>
                  <p>
                    {(archive.size / 1024 / 1024).toFixed(2)} MB ·{' '}
                    {archive.restorable
                      ? 'Available to restore'
                      : 'Cannot be restored by this server'}
                  </p>
                  <small>Archive {archive.id}</small>
                </div>
                <a
                  className="archive-action archive-action--outline"
                  href={`${endpoint}/${encodeURIComponent(archive.id)}/download`}
                >
                  Download archive ↓
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      {authorized && (
        <section className="archive-profile archive-tool-section" aria-labelledby="restore-title">
          <h2 id="restore-title">Restore from a recovery point</h2>
          <p className="workspace__lede">
            A restore can replace and delete current records. Create a new backup first if you may
            need to return to the current state.
          </p>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (event.currentTarget.reportValidity()) void run('preview');
            }}
          >
            <fieldset className="backup-source-choice">
              <legend>Archive source</legend>
              {(['stored', 'upload'] as const).map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="backup-source"
                    value={value}
                    checked={source === value}
                    disabled={pending}
                    onChange={() => {
                      setSource(value);
                      setUpload(null);
                      resetPreview();
                    }}
                  />
                  <span>{value === 'stored' ? 'Stored recovery point' : 'Upload an archive'}</span>
                </label>
              ))}
            </fieldset>
            {source === 'stored' ? (
              <>
                <div className="auth-field">
                  <label htmlFor="restore-archive">Recovery point</label>
                  <select
                    id="restore-archive"
                    value={selected}
                    required
                    disabled={pending}
                    onChange={(event) => {
                      setSelected(event.target.value);
                      resetPreview();
                    }}
                  >
                    <option value="">Choose a stored backup</option>
                    {backups
                      .filter((archive) => archive.restorable)
                      .map((archive) => (
                        <option key={archive.id} value={archive.id}>
                          {date(archive.created)} · {archive.id.slice(0, 8)}
                        </option>
                      ))}
                  </select>
                </div>
                {!backups.some((archive) => archive.restorable) && (
                  <p>
                    No restorable archives are stored yet. Create a backup or choose Upload an
                    archive.
                  </p>
                )}
              </>
            ) : (
              <div className="auth-field">
                <label htmlFor="restore-upload">Gramps Web backup archive</label>
                <input
                  id="restore-upload"
                  type="file"
                  accept=".tar,application/x-tar"
                  required
                  disabled={pending}
                  onChange={(event) => {
                    setUpload(event.target.files?.[0] ?? null);
                    resetPreview();
                  }}
                />
                <p className="transfer-file-note">
                  Choose an original .tar archive up to 100 MB. The uploaded archive is used for
                  this restore and is not added to your stored recovery points.
                </p>
                {upload && (
                  <p className="transfer-file-note">
                    {upload.name} · {(upload.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                )}
              </div>
            )}
            <label className="archive-checkbox">
              <input
                type="checkbox"
                checked={settings}
                disabled={pending}
                onChange={(event) => {
                  setSettings(event.target.checked);
                  resetPreview();
                }}
              />
              <span>Also restore Gramps tree settings</span>
            </label>
            <p className="transfer-file-note">
              Product accounts, memberships, and billing are not restored by this workflow.
            </p>
            <button type="submit" disabled={pending || (source === 'stored' ? !selected : !upload)}>
              Preview restore
            </button>
          </form>
          {preview?.summary && (
            <div className="transfer-preview">
              <h3>Restore preview</h3>
              <Changes summary={preview.summary} preview />
              <p className="workspace__lede">
                This preview describes the tree when it was generated. Concurrent edits can change
                the final restore changeset.
              </p>
              <label className="archive-checkbox">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  disabled={pending}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                />
                <span>
                  I reviewed the changes and understand that restoring can replace and delete
                  current records.
                </span>
              </label>
              <button
                type="button"
                disabled={pending || !acknowledged}
                onClick={() => setDialog(true)}
              >
                Review final confirmation
              </button>
            </div>
          )}
        </section>
      )}
      {completed && (
        <section className="archive-profile archive-tool-section">
          <h2>Last completed restore</h2>
          <Changes summary={completed} />
          <Link href={`${base}/people`}>Review the restored people</Link>
        </section>
      )}
      <aside className="archive-start" data-glow>
        <div>
          <h2>Media needs its own copy</h2>
          <p>
            Gramps backup archives contain tree data and references to media. Photo and document
            files must be protected through the server media-volume backup strategy.
          </p>
        </div>
      </aside>
      <ConfirmDialog
        open={dialog}
        title="Restore this tree?"
        description="The selected recovery point will replace tree data and may delete records added since that backup. Product users and memberships will remain unchanged. Restore only after reviewing the preview and keeping a current backup."
        confirmLabel="Restore tree"
        busyLabel="Starting restore…"
        busy={busy}
        error={error}
        onCancel={() => setDialog(false)}
        onConfirm={() => void run('restore')}
      />
    </main>
  );
}
