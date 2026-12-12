'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AuthCard } from '@/components/AuthCard';

export default function InvitationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [invitation, setInvitation] = useState<{ treeName: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const submitting = useRef(false);
  const endpoint = `/api/invitations/${encodeURIComponent(id)}`;
  const returnPath = `/invite/${id}`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          setSignIn(Boolean(data.signInRequired));
          throw new Error(data.error ?? 'Unable to open invitation.');
        }
        if (!controller.signal.aborted) {
          setInvitation(data);
          setError('');
          setSignIn(false);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to open invitation.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, revision]);
  async function accept() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(endpoint, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        setSignIn(Boolean(data.signInRequired));
        throw new Error(data.error ?? 'Unable to accept invitation.');
      }
      router.replace('/app/workspaces');
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Connection lost. Check My trees before accepting again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <AuthCard
      title={invitation ? `Join ${invitation.treeName}` : 'A family story is waiting'}
      lede="Each tree is a separate workspace. Joining this one does not share your other trees."
    >
      {loading && <p role="status">Opening invitation...</p>}
      {error && (
        <p className="auth-card__status" role="alert">
          {error}
        </p>
      )}
      {signIn ? (
        <p>
          <Link href={`/sign-in?next=${encodeURIComponent(returnPath)}`}>
            Sign in with the invited email
          </Link>
          <br />
          <Link href={`/register?next=${encodeURIComponent(returnPath)}`}>Create an account</Link>
        </p>
      ) : invitation ? (
        <>
          <p>
            Your role: <strong>{invitation.role}</strong>. The tree owner or an administrator can
            change your access later.
          </p>
          <button disabled={busy} onClick={() => void accept()}>
            {busy ? 'Joining workspace...' : 'Accept invitation'}
          </button>
        </>
      ) : (
        !loading && (
          <button
            onClick={() => {
              setLoading(true);
              setError('');
              setRevision((value) => value + 1);
            }}
          >
            Check invitation again
          </button>
        )
      )}
      <p className="auth-card__links">
        <Link href="/app/workspaces">Go to My trees</Link>
      </p>
    </AuthCard>
  );
}
