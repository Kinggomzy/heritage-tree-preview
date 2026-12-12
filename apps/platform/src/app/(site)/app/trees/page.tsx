'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth/client';

export default function TreesPage() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [allowance, setAllowance] = useState<{
    ownedTrees: number;
    limits: { treeLimit: number };
  } | null>(null);
  const [allowanceError, setAllowanceError] = useState('');
  const [failed, setFailed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/subscription', { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Unable to load your allowance.');
        setAllowance(data);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setAllowanceError(
            reason instanceof Error ? reason.message : 'Unable to load your allowance.',
          );
      });
    return () => controller.abort();
  }, []);

  async function createTree(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !event.currentTarget.reportValidity()) return;
    if (!name.trim()) {
      setFailed(true);
      setMessage('Enter a name for this family tree.');
      return;
    }
    setIsSubmitting(true);
    setFailed(false);
    setMessage('Creating your private workspace…');
    try {
      const response = await fetch('/api/trees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const result = (await response.json()) as {
        id?: string;
        organizationId?: string;
        error?: string;
        name?: string;
      };
      if (!response.ok || !result.id) throw new Error(result.error ?? 'Tree provisioning failed.');
      setMessage(`Tree “${result.name}” is ready.`);
      setName('');
      if (result.organizationId) {
        try {
          const active = await authClient.organization.setActive({
            organizationId: result.organizationId,
          });
          if (active.error) throw new Error('ACTIVATION_FAILED');
        } catch {
          setMessage('Your tree is ready. Open it from My trees to continue.');
          router.push('/app/workspaces');
          return;
        }
      }
      router.push(`/app/tree/${result.id}/tree`);
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : 'Tree provisioning failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href="/app/workspaces">My trees</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Create a tree</span>
      </nav>
      <h1 className="workspace__title">
        Every story starts
        <br />
        <em>with a name.</em>
      </h1>
      <div className="archive-create-layout">
        <section className="archive-profile" aria-labelledby="new-tree-title">
          <h2 id="new-tree-title">Name your family tree</h2>
          <form noValidate aria-busy={isSubmitting} onSubmit={createTree}>
            <div className="auth-field">
              <label htmlFor="tree-name">Tree name</label>
              <input
                id="tree-name"
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="For example, Our family history"
                maxLength={100}
                aria-describedby="tree-name-hint"
                disabled={isSubmitting}
                required
              />
              <p id="tree-name-hint" className="workspace__lede">
                You can change this name later.
              </p>
            </div>
            <button
              disabled={
                isSubmitting ||
                Boolean(allowance && allowance.ownedTrees >= allowance.limits.treeLimit)
              }
              type="submit"
            >
              {isSubmitting ? 'Creating tree…' : 'Create tree'}
            </button>
          </form>
          <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
            {message}
          </p>
        </section>
        <aside className="archive-create-guide" aria-labelledby="before-create-title">
          <h2 id="before-create-title">
            A separate space,
            <br />a shared story.
          </h2>
          <ul>
            <li>Each tree has its own people, records, and collaborators.</li>
            <li>You choose who can view or edit this workspace.</li>
            <li>Start with one person or import an existing GEDCOM file.</li>
          </ul>
          <div className="archive-create-allowance">
            <h3>Your tree allowance</h3>
            {allowance ? (
              <>
                <p>
                  <strong>
                    {allowance.ownedTrees} of {allowance.limits.treeLimit}
                  </strong>{' '}
                  trees used
                </p>
                {allowance.ownedTrees >= allowance.limits.treeLimit && (
                  <p>
                    Your current allowance is full. Manage an existing tree or request a plan
                    change.
                  </p>
                )}
              </>
            ) : (
              <p role="status">{allowanceError || 'Loading your allowance…'}</p>
            )}
            <Link href="/app/subscription">View membership</Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
