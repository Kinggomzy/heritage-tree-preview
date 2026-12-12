'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { authClient } from '@/lib/auth/client';
import { Icon } from '@/components/icons';

type TreeWorkspace = {
  id: string;
  name: string;
  status: 'active' | 'archived' | 'suspended';
  organizationId: string;
  organizationName: string;
  isOwner: boolean;
};

export default function WorkspacesPage() {
  const [trees, setTrees] = useState<TreeWorkspace[]>([]);
  const [status, setStatus] = useState('Loading workspaces…');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    void fetch('/api/trees')
      .then(async (response) => {
        const data = (await response.json()) as { trees?: TreeWorkspace[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? 'Unable to load workspaces.');
        setTrees(data.trees ?? []);
        setStatus('');
      })
      .catch((error: unknown) =>
        setStatus(error instanceof Error ? error.message : 'Unable to load workspaces.'),
      );
  }, []);

  async function activateTree(tree: TreeWorkspace) {
    if (openingId || tree.status !== 'active') return;
    setOpeningId(tree.id);
    setStatus(`Opening ${tree.name}…`);
    try {
      const result = await authClient.organization.setActive({
        organizationId: tree.organizationId,
      });
      if (result.error) {
        setStatus(result.error.message ?? 'Unable to activate this workspace.');
        return;
      }
      router.push(`/app/tree/${encodeURIComponent(tree.id)}/tree`);
    } catch {
      setStatus('This workspace could not be opened. Try again.');
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <main className="workspace archive-workspace">
      <header className="archive-page-heading">
        <div>
          <h1 className="workspace__title">
            Room for every
            <br />
            <em>branch of the family.</em>
          </h1>
        </div>
        <Link className="archive-action" href="/app/trees">
          Create a tree <span aria-hidden="true">+</span>
        </Link>
      </header>
      <div className="archive-tree-grid">
        {trees.map((tree) => (
          <article className="archive-tree-card" key={tree.id}>
            <div className="archive-tree-card__top">
              <Icon name="tree" size={22} />
              <span className="archive-tree-status">{tree.status}</span>
            </div>
            <h2>{tree.name}</h2>
            <p>{tree.organizationName}</p>
            <button
              disabled={Boolean(openingId) || tree.status !== 'active'}
              onClick={() => void activateTree(tree)}
            >
              {openingId === tree.id ? 'Opening…' : 'Open tree'}
            </button>
            {tree.isOwner && (
              <Link href={`/app/tree/${encodeURIComponent(tree.id)}/settings`}>Tree settings</Link>
            )}
            {tree.status !== 'active' && (
              <p>
                {tree.status === 'suspended'
                  ? 'This tree is suspended. Contact support to restore access.'
                  : tree.isOwner
                    ? 'This tree is archived. Restore it in Tree settings.'
                    : 'This tree is archived. Contact its owner to restore access.'}
              </p>
            )}
          </article>
        ))}
      </div>
      {!trees.length && !status && (
        <section className="archive-empty" data-glow>
          <Icon name="tree" size={22} />
          <h2>A new story starts here</h2>
          <p>Create your first tree, or accept an invitation from a relative.</p>
          <Link href="/app/trees">Create your first tree</Link>
        </section>
      )}
      <p className="archive-form-status" role="status" aria-live="polite">
        {status}
      </p>
    </main>
  );
}
