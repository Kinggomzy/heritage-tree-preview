'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { authClient } from '@/lib/auth/client';
import { PasswordField } from './PasswordField';
import { ConfirmDialog } from './ConfirmDialog';
import { useAuthSubmission } from './useAuthSubmission';

type SessionRow = {
  id: string;
  token: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  expiresAt: Date | string;
  ipAddress?: string | null;
  userAgent?: string | null;
};
function timestamp(value: Date | string) {
  const date = new Date(value instanceof Date ? value.getTime() : value);
  return Number.isFinite(date.getTime())
    ? `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
    : 'Not available';
}

export function AccountSettings({ section = 'home' }: { section?: 'home' | 'security' }) {
  const { data, isPending } = authClient.useSession();
  const destination = section === 'security' ? '/app/account/security' : '/app/account';
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href="/app">Workspace</Link>
        <span aria-hidden="true">/</span>
        <Link href="/app/account">Account</Link>
        {section === 'security' && (
          <>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Security</span>
          </>
        )}
      </nav>
      <h1 className="workspace__title">
        {section === 'security' ? 'Security & sessions' : 'Account settings'}
      </h1>
      {isPending ? (
        <p role="status">Opening your account…</p>
      ) : !data ? (
        <p>
          <Link href={`/sign-in?next=${encodeURIComponent(destination)}`}>
            Sign in to manage your account
          </Link>
        </p>
      ) : (
        <>
          <p className="workspace__lede">
            {data.user.name} · {data.user.email}
          </p>
          {section === 'home' ? (
            <section className="archive-profile archive-tool-section">
              <h2>Manage your account</h2>
              <p>Email {data.user.emailVerified ? 'verified' : 'not yet verified'}.</p>
              {!data.user.emailVerified && (
                <p>
                  <Link href="/verify-email">Request a verification email</Link>
                </p>
              )}
              <ul className="archive-account-links">
                <li>
                  <Link href="/app/account/profile">Edit your profile name</Link>
                </li>
                <li>
                  <Link href="/app/account/security">
                    Change password and review signed-in devices
                  </Link>
                </li>
                <li>
                  <Link href="/app/account/subscription">Manage your plan and requests</Link>
                </li>
              </ul>
            </section>
          ) : (
            <SecuritySettings key={data.user.id} userId={data.user.id} />
          )}
        </>
      )}
    </main>
  );
}

function SecuritySettings({ userId }: { userId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const { message, failed, isSubmitting, submit } = useAuthSubmission();
  const [revision, setRevision] = useState(0);
  return (
    <>
      <section className="archive-profile archive-tool-section">
        <h2>Change your password</h2>
        <p>
          Use your current password to choose a new one. Other devices will be signed out after the
          change.
        </p>
        <form
          ref={form}
          className="auth-form"
          noValidate
          aria-busy={isSubmitting}
          onSubmit={(event) =>
            void submit(
              event,
              (data) => {
                const newPassword = String(data.get('newPassword') || '');
                if (newPassword !== data.get('confirmPassword'))
                  return Promise.resolve({ error: { message: 'The new passwords do not match.' } });
                return authClient.changePassword({
                  currentPassword: String(data.get('currentPassword') || ''),
                  newPassword,
                  revokeOtherSessions: true,
                });
              },
              'Password changed. Other devices have been signed out.',
              () => {
                form.current?.reset();
                setRevision((value) => value + 1);
              },
            )
          }
        >
          <PasswordField
            id="account-current-password"
            name="currentPassword"
            label="Current password"
            autoComplete="current-password"
            disabled={isSubmitting}
          />
          <PasswordField
            id="account-new-password"
            name="newPassword"
            label="New password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            disabled={isSubmitting}
          />
          <PasswordField
            id="account-confirm-password"
            name="confirmPassword"
            label="Confirm new password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            disabled={isSubmitting}
          />
          <button disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Changing password…' : 'Change password'}
          </button>
        </form>
        {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
        <p>
          <Link href="/forgot-password">Forgot your current password?</Link>
        </p>
      </section>
      <SessionManager key={revision} userId={userId} />
    </>
  );
}

function SessionManager({ userId }: { userId: string }) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [currentId, setCurrentId] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(24);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ token?: string; label: string } | null>(null);
  const submitting = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      authClient.listSessions({ fetchOptions: { signal: controller.signal } }),
      authClient.getSession({
        query: { disableCookieCache: true },
        fetchOptions: { signal: controller.signal },
      }),
    ])
      .then(([list, current]) => {
        if (controller.signal.aborted) return;
        if (list.error || current.error || !current.data || current.data.user.id !== userId)
          throw new Error('Sign in again to review your current sessions.');
        setSessions(list.data || []);
        setCurrentId(current.data.session.id);
        setLoaded(true);
        setError('');
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load sessions.');
      });
    return () => controller.abort();
  }, [userId, attempt]);
  async function revoke() {
    if (!review || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const result = review.token
        ? await authClient.revokeSession({ token: review.token })
        : await authClient.revokeOtherSessions();
      if (result.error)
        throw new Error(result.error.message || 'Session revocation could not be confirmed.');
      setStatus('Selected sessions signed out.');
      setLoaded(false);
      setAttempt((value) => value + 1);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Unable to confirm this change. Refresh sessions before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
      setReview(null);
    }
  }
  function refresh() {
    setLoaded(false);
    setError('');
    setAttempt((value) => value + 1);
  }
  return (
    <section className="archive-profile archive-tool-section">
      <h2>Signed-in devices</h2>
      <p>
        Review your active sessions. Ending another session signs out that device; your current
        session stays signed in.
      </p>
      {error && (
        <div>
          <p role="alert">{error}</p>
          <p>
            <Link href="/sign-in?next=%2Fapp%2Faccount%2Fsecurity">Sign in again</Link>
          </p>
        </div>
      )}
      {status && <p role="status">{status}</p>}
      <button type="button" disabled={busy} onClick={refresh}>
        {error ? 'Retry session list' : 'Refresh sessions'}
      </button>
      {!loaded && !error ? (
        <p role="status">Loading sessions…</p>
      ) : loaded ? (
        <>
          {!sessions.length && <p>No active sessions were returned. Refresh or sign in again.</p>}
          <ul className="archive-session-list">
            {sessions.slice(0, limit).map((session) => (
              <li key={session.id}>
                <h3>{session.id === currentId ? 'This device' : 'Another signed-in device'}</h3>
                <dl>
                  <dt>Started</dt>
                  <dd>{timestamp(session.createdAt)}</dd>
                  <dt>Last active</dt>
                  <dd>{timestamp(session.updatedAt)}</dd>
                  <dt>Expires</dt>
                  <dd>{timestamp(session.expiresAt)}</dd>
                </dl>
                {session.ipAddress && <p>IP address: {session.ipAddress}</p>}
                {session.userAgent && (
                  <details>
                    <summary>Browser details</summary>
                    <p>{session.userAgent}</p>
                  </details>
                )}
                {session.id !== currentId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setReview({
                        token: session.token,
                        label: `the session started ${timestamp(session.createdAt)}`,
                      })
                    }
                  >
                    Sign out this device
                  </button>
                )}
              </li>
            ))}
          </ul>
          {sessions.length > limit && (
            <button type="button" disabled={busy} onClick={() => setLimit((value) => value + 24)}>
              Show more sessions
            </button>
          )}
          {sessions.some((session) => session.id !== currentId) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setReview({ label: 'all your other devices' })}
            >
              Sign out all other devices
            </button>
          )}
        </>
      ) : null}
      <ConfirmDialog
        open={!!review}
        title="Sign out other devices?"
        description={`End ${review?.label || 'the selected session'}? This device stays signed in. Other devices will need to sign in again.`}
        confirmLabel="Sign out devices"
        busyLabel="Signing out devices…"
        busy={busy}
        onCancel={() => setReview(null)}
        onConfirm={() => void revoke()}
      />
    </section>
  );
}
