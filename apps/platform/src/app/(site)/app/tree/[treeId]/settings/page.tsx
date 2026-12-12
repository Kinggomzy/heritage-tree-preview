'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';

type TreeAction = 'rename' | 'archive' | 'restore' | 'transfer-owner';

export default function TreeSettingsPage() {
  const params = useParams<{ treeId: string }>();
  const router = useRouter();
  const [name, setName] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [newOwnerUserId, setNewOwnerUserId] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [tree, setTree] = useState<{ name: string; status: string } | null>(null);
  const [members, setMembers] = useState<{ userId: string; name: string; email: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<TreeAction | 'delete' | null>(null);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const treeId = params.treeId;

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/trees/${encodeURIComponent(treeId)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Unable to load settings.');
        if (!controller.signal.aborted) {
          setTree(data.tree);
          setName(data.tree.name);
          setMembers(data.members);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setLoadError(error instanceof Error ? error.message : 'Unable to load settings.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [treeId, revision]);

  async function patch(action: TreeAction) {
    if (submitting.current) return;
    submitting.current = true;
    setFailed(false);
    setBusy(true);
    setStatus('Saving…');
    try {
      const response = await fetch(`/api/trees/${encodeURIComponent(treeId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(action === 'rename' ? { name } : {}),
          ...(action === 'transfer-owner' ? { newOwnerUserId } : {}),
        }),
      });
      const result = (await response.json()) as { error?: string; name?: string; status?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to update this tree.');
      if (result.name) setName(result.name);
      setPending(null);
      if (action === 'transfer-owner') {
        router.replace('/app/workspaces');
        router.refresh();
        return;
      }
      if (result.name && result.status) setTree({ name: result.name, status: result.status });
      setStatus(action === 'rename' ? 'Tree renamed.' : `Tree is now ${result.status}.`);
      router.refresh();
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof Error ? error.message : 'Unable to update this tree.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function deleteTree() {
    if (submitting.current) return;
    submitting.current = true;
    setFailed(false);
    setBusy(true);
    setStatus('Deleting workspace…');
    try {
      const response = await fetch(`/api/trees/${encodeURIComponent(treeId)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmName: confirmation }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? 'Unable to delete this tree.');
      setPending(null);
      router.replace('/app/workspaces');
      router.refresh();
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof Error ? error.message : 'Unable to delete this tree.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href="/app/workspaces">My trees</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Tree settings</span>
      </nav>
      <h1 className="workspace__title">
        A home for
        <br />
        <em>your family history.</em>
      </h1>
      <p className="workspace__lede">Manage this tree’s name, availability and ownership.</p>
      {loading && <p role="status">Loading settings…</p>}
      {loadError && (
        <section className="archive-empty" data-glow>
          <h2>Settings unavailable</h2>
          <p role="alert">{loadError}</p>
          <button
            onClick={() => {
              setLoadError('');
              setLoading(true);
              setRevision((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      )}
      {tree && (
        <div className="archive-settings-stack">
          {tree.status === 'suspended' ? (
            <section className="archive-profile">
              <h2>Tree suspended</h2>
              <p>
                This tree is suspended by the platform. Contact <Link href="/contact">support</Link>{' '}
                to restore access.
              </p>
            </section>
          ) : (
            <>
              <p>
                <Link href={`/app/tree/${encodeURIComponent(treeId)}/members`}>Manage members</Link>
              </p>
              <section className="archive-profile">
                <h2>Rename tree</h2>
                <form
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (event.currentTarget.reportValidity()) void patch('rename');
                  }}
                >
                  <div className="auth-field">
                    <label htmlFor="tree-name">New name</label>
                    <input
                      id="tree-name"
                      required
                      maxLength={100}
                      disabled={busy}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !name.trim() || name.trim() === tree.name}
                  >
                    Save name
                  </button>
                </form>
              </section>
              <section className="archive-profile">
                <h2>Take a pause</h2>
                <p>
                  {tree.status === 'archived'
                    ? 'Your records are preserved. Restore this tree to let collaborators open it again.'
                    : 'Archiving preserves records and pauses access for all collaborators. Archived trees still count toward your plan.'}
                </p>
                <button
                  disabled={busy}
                  onClick={() => {
                    setStatus('');
                    setFailed(false);
                    setPending(tree.status === 'archived' ? 'restore' : 'archive');
                  }}
                >
                  {tree.status === 'archived' ? 'Restore tree' : 'Archive tree'}
                </button>
              </section>
              <section className="archive-profile">
                <h2>Pass on the care</h2>
                <p>
                  Transfer ownership to an existing member. You will stay as an administrator. Their
                  plan must support this tree and its collaborators.
                </p>
                <div className="auth-field">
                  <label htmlFor="new-owner-user-id">New owner</label>
                  <select
                    id="new-owner-user-id"
                    disabled={busy}
                    value={newOwnerUserId}
                    onChange={(event) => setNewOwnerUserId(event.target.value)}
                  >
                    <option value="">Choose a workspace member</option>
                    {members.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.name} · {member.email}
                      </option>
                    ))}
                  </select>
                </div>
                {!members.length && <p>Invite a member before transferring ownership.</p>}
                <button
                  disabled={busy || !newOwnerUserId.trim()}
                  onClick={() => {
                    setStatus('');
                    setFailed(false);
                    setPending('transfer-owner');
                  }}
                >
                  Review transfer
                </button>
              </section>
            </>
          )}
          <section className="archive-profile">
            <h2>Remove this workspace</h2>
            <p>
              Deletion disables the native tree and removes its product workspace and memberships.
              This cannot be undone here. Stored backups follow the platform retention policy.
            </p>
            {tree.status === 'active' && (
              <p>
                <Link href={`/app/tree/${encodeURIComponent(treeId)}/backups`}>
                  Download a backup first
                </Link>
              </p>
            )}
            <div className="auth-field">
              <label htmlFor="confirm-tree-name">Type “{tree.name}” to confirm</label>
              <input
                id="confirm-tree-name"
                disabled={busy}
                autoComplete="off"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </div>
            <button
              disabled={busy || confirmation.trim() !== tree.name}
              onClick={() => {
                setStatus('');
                setFailed(false);
                setPending('delete');
              }}
            >
              Review deletion
            </button>
          </section>
        </div>
      )}
      {!pending && status && (
        <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
          {status}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending === 'delete'
            ? 'Delete workspace?'
            : pending === 'transfer-owner'
              ? 'Transfer ownership?'
              : pending === 'archive'
                ? 'Archive tree?'
                : 'Restore tree?'
        }
        description={
          pending === 'delete'
            ? `“${tree?.name}” will be removed and its native tree disabled.`
            : pending === 'transfer-owner'
              ? `The selected member will own “${tree?.name}”. You will remain an administrator.`
              : pending === 'archive'
                ? 'All members will lose access until you restore the tree. Records are preserved.'
                : 'This workspace will become available to its members again.'
        }
        confirmLabel={
          pending === 'delete'
            ? 'Delete workspace'
            : pending === 'transfer-owner'
              ? 'Transfer ownership'
              : pending === 'archive'
                ? 'Archive tree'
                : 'Restore tree'
        }
        busy={busy}
        busyLabel="Saving…"
        error={failed ? status : ''}
        onCancel={() => {
          if (!busy) {
            setPending(null);
            setStatus('');
          }
        }}
        onConfirm={() => {
          if (pending === 'delete') void deleteTree();
          else if (pending) void patch(pending);
        }}
      />
    </main>
  );
}
