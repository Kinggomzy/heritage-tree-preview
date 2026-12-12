'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { TransferAction, TransferSummary } from '@/lib/gramps/transfer-jobs';

type Job = {
  state: 'processing' | 'complete';
  ticket: string;
  summary?: TransferSummary;
  downloadable?: boolean;
};
type Capabilities = { import: boolean; export: boolean; privateRecords: boolean };

function Summary({ summary }: { summary: TransferSummary }) {
  return (
    <div className="transfer-summary">
      <dl>
        {Object.entries(summary.counts).map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{count.toLocaleString('en-IN')}</dd>
          </div>
        ))}
      </dl>
      {summary.messages.length > 0 && (
        <details>
          <summary>Review importer or exporter messages ({summary.messages.length})</summary>
          <ul>
            {summary.messages.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </details>
      )}
      {summary.searchIndexPending && (
        <p>
          Records have been imported. Search indexes are updating, so new results may take a little
          longer to appear.
        </p>
      )}
    </div>
  );
}

export function GedcomWorkspace({ treeId }: { treeId: string }) {
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Job | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [action, setAction] = useState<TransferAction>('preview');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [exportJob, setExportJob] = useState<Job | null>(null);
  const [importSummary, setImportSummary] = useState<TransferSummary | null>(null);
  const submission = useRef<AbortController | null>(null);
  const requestBusy = useRef(false);
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/gedcom`;
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const pending = busy || job?.state === 'processing';
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Unable to load transfer permissions.');
        if (controller.signal.aborted) return;
        setCapabilities(body.capabilities);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setLoadError(reason instanceof Error ? reason.message : 'Unable to open transfers.');
      });
    return () => {
      controller.abort();
      submission.current?.abort();
    };
  }, [endpoint, loadAttempt]);
  const processingTicket = job?.state === 'processing' ? job.ticket : '';
  useEffect(() => {
    if (!processingTicket) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let polls = 0;
    async function poll() {
      try {
        const response = await fetch(
          `${endpoint}/job?ticket=${encodeURIComponent(processingTicket)}`,
          { signal: controller.signal },
        );
        const body = await response.json();
        if (!response.ok || !body.job) {
          if (response.status === 422) {
            setJob(null);
            setStatus('The transfer did not complete. Review the error before trying again.');
          }
          throw new Error(body.error || 'Unable to check this transfer.');
        }
        const next = body.job as Job;
        if (next.state === 'processing') {
          if (++polls >= 45) {
            setWaiting(true);
            setBusy(false);
            setStatus('Your transfer is still processing. Check again to keep following it.');
            return;
          }
          timer = setTimeout(() => void poll(), 2000);
          return;
        }
        setJob(next);
        setBusy(false);
        setWaiting(false);
        if (action === 'preview') {
          setPreview(next);
          setStatus('Preview ready. Review the records and messages before confirming.');
        } else if (action === 'export') {
          setExportJob(next);
          setStatus('Your export is ready to download.');
        } else {
          setImportSummary(next.summary ?? null);
          setPreview(null);
          setConfirmed(false);
          setStatus('Import completed. Review the summary and open your tree.');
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
              : 'Unable to check the transfer right now. Your server job may still be running.',
          );
        }
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [processingTicket, endpoint, action, pollAttempt]);

  async function start(nextAction: TransferAction, exportForm?: FormData) {
    if (requestBusy.current || pending) return;
    if (nextAction !== 'export' && !file) {
      setError('Choose a GEDCOM file first.');
      return;
    }
    requestBusy.current = true;
    setBusy(true);
    setWaiting(false);
    setAction(nextAction);
    setJob(null);
    setError('');
    setStatus(
      nextAction === 'preview'
        ? 'Uploading the file for preview…'
        : nextAction === 'import'
          ? 'Starting the confirmed import…'
          : 'Preparing your export…',
    );
    const controller = new AbortController();
    submission.current = controller;
    try {
      let response: Response;
      if (nextAction === 'export') {
        setExportJob(null);
        response = await fetch(`${endpoint}/export`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            privateRecords: exportForm?.get('privateRecords') === 'on',
            living: exportForm?.get('living'),
          }),
          signal: controller.signal,
        });
      } else {
        const data = new FormData();
        data.set('file', file!);
        data.set('dryRun', String(nextAction === 'preview'));
        data.set('confirmed', String(confirmed));
        if (preview) data.set('previewTicket', preview.ticket);
        response = await fetch(`${endpoint}/import`, {
          method: 'POST',
          body: data,
          signal: controller.signal,
        });
      }
      const body = await response.json();
      if (!response.ok || !body.job)
        throw new Error(body.error || 'The transfer could not be started.');
      const next = body.job as Job;
      setJob(next);
      if (next.state === 'processing')
        setStatus(
          nextAction === 'preview'
            ? 'Gramps is reading the preview…'
            : nextAction === 'import'
              ? 'Gramps is importing the records…'
              : 'Gramps is generating your export…',
        );
      else {
        setBusy(false);
        if (nextAction === 'preview') {
          setPreview(next);
          setStatus('Preview ready. Review the records and messages before confirming.');
        } else if (nextAction === 'export') {
          setExportJob(next);
          setStatus('Your export is ready to download.');
        } else {
          setImportSummary(next.summary ?? null);
          setPreview(null);
          setConfirmed(false);
          setStatus('Import completed. Review the summary and open your tree.');
        }
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        setBusy(false);
        setStatus(
          nextAction === 'import'
            ? 'The import request was not confirmed. Review the tree before retrying.'
            : 'The request was not completed. Your selections are still here.',
        );
        setError(
          reason instanceof Error &&
            !(reason instanceof TypeError) &&
            !(reason instanceof SyntaxError)
            ? reason.message
            : 'Unable to connect. Review the tree before retrying an import.',
        );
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
        <span aria-current="page">Import & export</span>
      </nav>
      <h1 className="workspace__title">
        Bring your story.
        <br />
        <em>Take it with you.</em>
      </h1>
      <p className="workspace__lede">
        Use GEDCOM to move family records between genealogy tools. Preview an import before changing
        this tree, or create a copy to keep.
      </p>
      {loadError ? (
        <section className="archive-empty" data-glow>
          <p role="alert">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoadError('');
              setLoadAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : !capabilities ? (
        <p role="status">Loading transfer permissions…</p>
      ) : (
        <>
          <section
            className="archive-profile transfer-status"
            aria-label="Transfer status"
            aria-busy={pending}
          >
            <p role="status">{status || 'Choose an import or export below.'}</p>
            {error && <p role="alert">{error}</p>}
            {waiting && processingTicket && (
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
                  Check transfer again
                </button>
                <p>
                  The server job can continue while you are away. Review the tree before starting
                  the same import again.
                </p>
              </>
            )}
          </section>
          <div className="transfer-panels">
            <section className="archive-profile" aria-labelledby="gedcom-import-heading">
              <h2 id="gedcom-import-heading">Import a GEDCOM</h2>
              {!capabilities.import ? (
                <p>
                  Your role cannot import records. Ask the tree owner or an administrator for help.
                </p>
              ) : (
                <>
                  <p>
                    Choose a .ged or .gedcom file, up to 50 MB. Keep a backup of the tree before
                    importing.
                  </p>
                  <p>
                    Use GEDCOM 5.5.1. GEDCOM 7 is not supported by this deployment. If your file
                    uses version 7, keep the original and export a 5.5.1 copy from its genealogy
                    tool. Review any conversion warnings before importing.
                  </p>
                  <div className="auth-field">
                    <label htmlFor="gedcom-file">GEDCOM file</label>
                    <input
                      id="gedcom-file"
                      type="file"
                      accept=".ged,.gedcom"
                      disabled={pending}
                      onChange={(event) => {
                        setFile(event.target.files?.[0] ?? null);
                        setPreview(null);
                        setConfirmed(false);
                        setImportSummary(null);
                        setError('');
                      }}
                    />
                  </div>
                  <p className="transfer-file-note">
                    {file
                      ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`
                      : 'Your file stays selected if an upload fails.'}
                  </p>
                  <button
                    type="button"
                    disabled={pending || !file}
                    onClick={() => void start('preview')}
                  >
                    Preview this file
                  </button>
                  {preview?.summary && (
                    <div className="transfer-preview">
                      <h3>Import preview</h3>
                      <Summary summary={preview.summary} />
                      <form
                        noValidate
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (event.currentTarget.reportValidity()) void start('import');
                        }}
                      >
                        <label className="archive-checkbox">
                          <input
                            type="checkbox"
                            required
                            checked={confirmed}
                            disabled={pending}
                            onChange={(event) => setConfirmed(event.target.checked)}
                          />
                          <span>
                            I have reviewed this preview and want to import these records into this
                            tree.
                          </span>
                        </label>
                        <button type="submit" disabled={pending || !confirmed}>
                          Confirm import
                        </button>
                      </form>
                    </div>
                  )}
                  {importSummary && (
                    <div className="transfer-preview">
                      <h3>Import completed</h3>
                      <Summary summary={importSummary} />
                      <Link
                        className="archive-action archive-action--outline"
                        href={`${base}/people`}
                      >
                        Open people
                      </Link>
                    </div>
                  )}
                </>
              )}
            </section>
            <section className="archive-profile" aria-labelledby="gedcom-export-heading">
              <h2 id="gedcom-export-heading">Export your tree</h2>
              {!capabilities.export ? (
                <p>
                  Your role cannot export this tree. Ask the owner or an administrator for a copy.
                </p>
              ) : (
                <>
                  <p>
                    Choose how living people and private records should appear in your GEDCOM copy.
                  </p>
                  <form
                    noValidate
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (event.currentTarget.reportValidity())
                        void start('export', new FormData(event.currentTarget));
                    }}
                  >
                    <div className="auth-field">
                      <label htmlFor="export-living">Living people</label>
                      <select
                        id="export-living"
                        name="living"
                        defaultValue="FullNameOnly"
                        disabled={pending}
                      >
                        <option value="IncludeAll">Include all information</option>
                        <option value="FullNameOnly">Full name only</option>
                        <option value="LastNameOnly">Last name only</option>
                        <option value="ReplaceCompleteName">Replace names</option>
                        <option value="ExcludeAll">Exclude living people</option>
                      </select>
                    </div>
                    {capabilities.privateRecords && (
                      <label className="archive-checkbox">
                        <input type="checkbox" name="privateRecords" disabled={pending} />
                        <span>Include records marked private</span>
                      </label>
                    )}
                    <button type="submit" disabled={pending}>
                      Create GEDCOM export
                    </button>
                  </form>
                  {exportJob?.downloadable && (
                    <div className="transfer-preview">
                      <h3>Your copy is ready</h3>
                      {exportJob.summary && <Summary summary={exportJob.summary} />}
                      <a
                        className="archive-action"
                        href={`${endpoint}/job?ticket=${encodeURIComponent(exportJob.ticket)}&download=1`}
                      >
                        Download GEDCOM ↓
                      </a>
                      <p className="transfer-file-note">
                        Download links are temporary. Generate another export if a link expires or
                        has already been used.
                      </p>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
          <aside className="archive-start" data-glow>
            <div>
              <h2>Photos travel separately</h2>
              <p>
                A GEDCOM file contains family records and may reference media files. Keep the
                original photos and documents separately; referenced paths do not upload their files
                automatically.
              </p>
              <Link href={`${base}/backups`}>Open backups</Link>
            </div>
          </aside>
        </>
      )}
    </main>
  );
}
