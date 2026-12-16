import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PublicTreeView } from '@/components/PublicTreeView';
import { Icon } from '@/components/icons';
import { loadPublicTree } from '@/lib/public-trees/load';

export const dynamic = 'force-dynamic';
type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ person?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tree = await loadPublicTree((await params).slug);
  // Family trees are never indexed by search engines.
  return {
    title: tree ? `${tree.name} — family tree` : 'Family tree',
    robots: { index: false, follow: false },
  };
}

export default async function PublicTreePage({ params, searchParams }: Props) {
  const start = (await searchParams)?.person;
  const tree = await loadPublicTree((await params).slug);
  if (!tree) notFound();
  const members = tree.people.length - tree.named;
  return (
    <main className="mk">
      <header className="mk-hero">
        <h1 className="mk-hero__title">{tree.name}</h1>
        <p className="mk-hero__lead">
          {tree.tagline || 'A family tree shared by its owner for anyone to browse.'}
        </p>
        <ul className="public-facts" aria-label="About this tree">
          <li>
            <strong>{tree.named}</strong> people shown by name
          </li>
          {members > 0 && (
            <li>
              <strong>{members}</strong> private members
            </li>
          )}
          {tree.surnames.length > 0 && <li>{tree.surnames.join(', ')}</li>}
        </ul>
      </header>
      <section className="public-tree workspace archive-workspace" aria-label="Family tree">
        <PublicTreeView
          slug={tree.slug}
          people={tree.people}
          families={tree.families}
          start={start}
        />
      </section>
      <aside className="public-notice glow-card" data-glow>
        <Icon name="lock" size={22} />
        <div>
          <h2>Shared with care</h2>
          <p>
            The owner chooses how each person appears. People shown as private members, and anyone
            hidden, are not named here. If something should not be public,{' '}
            <Link href={`/contact?about=${encodeURIComponent(`Public tree: ${tree.name}`)}`}>
              tell us
            </Link>{' '}
            and we will look at it quickly.
          </p>
        </div>
        <Link className="glow-button" href="/register">
          Start your own tree <Icon name="arrow" size={18} />
        </Link>
      </aside>
    </main>
  );
}
