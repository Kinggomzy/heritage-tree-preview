import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicTreeCard } from '@/components/PublicTreeShowcase';
import { PageHero } from '@/components/Marketing';
import { listPublicCards } from '@/lib/public-trees/load';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Family trees to browse',
  description: 'Family trees their owners have chosen to share, read-only.',
  robots: { index: false, follow: false },
};

export default async function TreesPage() {
  const cards = await listPublicCards().catch(() => []);
  return (
    <main className="mk">
      <PageHero
        title="Family trees to browse."
        lead="Each of these was shared by its owner. People appear only as their family chose: by name, as a private member, or not at all."
      />
      {cards.length ? (
        <ul className="tree-cards">
          {cards.map((card, index) => (
            <li key={card.slug}>
              <PublicTreeCard card={card} rank={index + 1} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mk-prose">
          No trees are listed yet. <Link href="/register">Start yours</Link> and, if you like, share
          it from its public listing settings.
        </p>
      )}
    </main>
  );
}
