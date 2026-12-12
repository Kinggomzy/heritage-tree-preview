'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type { ManagedProductUser } from '../product-users';
import './product-users.css';

type Result = { users: ManagedProductUser[]; total: number; page: number; hasMore: boolean };
export function ProductUsersPanel() {
  const router = useRouter(),
    params = useSearchParams();
  const query = params.get('q') || '',
    page = params.get('page') || '1';
  const [draft, setDraft] = useState(query),
    [composing, setComposing] = useState(false);
  const [result, setResult] = useState<{ key: string; data?: Result; error?: string }>();
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<ManagedProductUser>();
  const [reason, setReason] = useState(''),
    [reasonInvalid, setReasonInvalid] = useState(false);
  const [busy, setBusy] = useState(false),
    [review, setReview] = useState(false);
  const [feedback, setFeedback] = useState(''),
    [actionError, setActionError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null),
    reasonRef = useRef<HTMLTextAreaElement>(null);
  const submitting = useRef(false);
  const search = new URLSearchParams({ q: query, page });
  const key = `${search}:${refresh}`;
  const href = (q: string, p = 1) =>
    `/admin/product-users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/product-users?${new URLSearchParams({ q: query, page })}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Product users could not be loaded.');
        if (!controller.signal.aborted) setResult({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({
            key,
            error: error instanceof Error ? error.message : 'Product users could not be loaded.',
          });
      });
    return () => controller.abort();
  }, [query, page, key]);
  useEffect(() => {
    if (composing || draft.trim() === query) return;
    const timer = setTimeout(() => router.replace(href(draft.trim())), 300);
    return () => clearTimeout(timer);
  }, [draft, query, composing, router]);
  const pending = result?.key !== key;
  const data = !pending ? result?.data : undefined;
  async function save() {
    if (!selected || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setActionError('');
    setFeedback('');
    try {
      const next = selected.status === 'active' ? 'suspended' : 'active';
      const response = await fetch('/api/product-users/access', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selected.id,
          status: next,
          reason,
          expectedVersion: selected.version,
        }),
      });
      const value = await response.json();
      if (!response.ok || value.status !== next)
        throw new Error(
          value.error ||
            'Account access could not be confirmed. Refresh users before trying again.',
        );
      setFeedback(
        `${selected.name || selected.email}: access ${next === 'active' ? 'reactivated' : 'suspended'}.`,
      );
      setReview(false);
      setSelected(undefined);
      setReason('');
      setRefresh((value) => value + 1);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Connection lost. Refresh users before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <form
        noValidate
        className="product-users__search"
        onSubmit={(event) => {
          event.preventDefault();
          if (!composing) router.replace(href(draft.trim()));
        }}
      >
        <label htmlFor="product-user-query">Search names and email addresses</label>
        <div>
          <input
            ref={searchRef}
            id="product-user-query"
            type="search"
            maxLength={200}
            value={draft}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={(event) => {
              setComposing(false);
              setDraft(event.currentTarget.value);
            }}
          />
          {draft && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setDraft('');
                router.replace(href(''));
                searchRef.current?.focus();
              }}
            >
              Clear search
            </button>
          )}
          <button type="submit" disabled={busy}>
            Search
          </button>
        </div>
      </form>
      <p className="product-users__status" role="status">
        {pending
          ? 'Loading product users…'
          : data
            ? `${data.total} product accounts${query ? ' match this search' : ''}.`
            : ''}{' '}
        {feedback}
      </p>
      {!pending && result?.error && <p role="alert">{result.error}</p>}
      <button
        type="button"
        disabled={busy || pending}
        onClick={() => {
          setSelected(undefined);
          setReason('');
          setActionError('');
          setRefresh((value) => value + 1);
        }}
      >
        Refresh users
      </button>
      <p className="product-users__help">Refreshing clears any unsubmitted access review.</p>
      {!pending && data && !data.users.length && (
        <section className="product-users__card">
          <h2>No product users found</h2>
          <p>
            {query
              ? 'Try another name or email address, or clear this search.'
              : 'New product registrations will appear here.'}
          </p>
        </section>
      )}
      {data && (
        <ul className="product-users__list">
          {data.users.map((user) => (
            <li className="product-users__card" key={user.id}>
              <h2>{user.name || 'Unnamed account'}</h2>
              <p>{user.email}</p>
              <dl>
                <div>
                  <dt>Account access</dt>
                  <dd>{user.status === 'active' ? 'Active' : 'Suspended'}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{user.emailVerified ? 'Verified' : 'Unverified'}</dd>
                </div>
                <div>
                  <dt>Registered</dt>
                  <dd>
                    <time dateTime={user.createdAt}>
                      {new Intl.DateTimeFormat('en-IN', {
                        dateStyle: 'medium',
                        timeZone: 'UTC',
                      }).format(new Date(user.createdAt))}
                    </time>{' '}
                    UTC
                  </dd>
                </div>
              </dl>
              {user.reason && (
                <details>
                  <summary>Last access reason</summary>
                  <p>{user.reason}</p>
                </details>
              )}
              <button
                type="button"
                disabled={busy || Boolean(selected && selected.id !== user.id)}
                onClick={() => {
                  setSelected(user);
                  setReason('');
                  setReasonInvalid(false);
                  setActionError('');
                  setFeedback('');
                }}
              >
                {user.status === 'active' ? 'Suspend access' : 'Reactivate access'}
              </button>
              {selected?.id === user.id && (
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!reason.trim() || reason.length > 2000) {
                      setReasonInvalid(true);
                      reasonRef.current?.focus();
                      return;
                    }
                    setReasonInvalid(false);
                    setReview(true);
                  }}
                >
                  <label htmlFor="product-user-access-reason">Reason for this access change</label>
                  <textarea
                    ref={reasonRef}
                    id="product-user-access-reason"
                    className="product-users__reason resize-none"
                    value={reason}
                    required
                    maxLength={2000}
                    rows={4}
                    disabled={busy}
                    aria-invalid={reasonInvalid}
                    aria-describedby="product-user-access-help"
                    onChange={(event) => {
                      setReason(event.target.value);
                      event.currentTarget.style.height = 'auto';
                      event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px`;
                    }}
                  />
                  <p id="product-user-access-help">
                    {reasonInvalid ? 'Enter a reason up to 2,000 characters. ' : ''}This reason is
                    visible only to platform staff.
                  </p>
                  {actionError && <p role="alert">{actionError}</p>}
                  <div className="product-users__actions">
                    <button type="submit" disabled={busy}>
                      Review access change
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setSelected(undefined);
                        setReason('');
                        setActionError('');
                      }}
                    >
                      Discard review
                    </button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && (
        <nav className="product-users__pages" aria-label="Product user pages">
          {data.page > 1 && <Link href={href(query, data.page - 1)}>Previous page</Link>}
          <span>Page {data.page}</span>
          {data.hasMore && <Link href={href(query, data.page + 1)}>Next page</Link>}
        </nav>
      )}
      <ConfirmDialog
        open={review}
        title={`${selected?.status === 'active' ? 'Suspend' : 'Reactivate'} ${selected?.name || selected?.email || 'this account'}?`}
        description={
          selected?.status === 'active'
            ? `Suspend ${selected.email} from family workspace operations. The account and family data are retained; billing is unchanged.`
            : `Restore ${selected?.email} to its existing workspace permissions. Suspended trees and email-verification requirements still apply.`
        }
        confirmLabel={selected?.status === 'active' ? 'Suspend access' : 'Reactivate access'}
        busyLabel="Saving access…"
        busy={busy}
        error={actionError}
        onCancel={() => setReview(false)}
        onConfirm={() => void save()}
      />
    </>
  );
}
