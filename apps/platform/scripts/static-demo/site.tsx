/** The public pages of the real site, rendered from the same page components. */
import { useEffect, useState, type ReactElement } from 'react';
import Home from '../../src/app/(site)/page';
import FeaturesPage from '../../src/app/(site)/features/page';
import AboutPage from '../../src/app/(site)/about/page';
import SecurityPage from '../../src/app/(site)/security/page';
import TreesPage from '../../src/app/(site)/trees/page';
import PublicPersonPage from '../../src/app/(site)/trees/[slug]/people/[handle]/page';
import PublicTreePage from '../../src/app/(site)/trees/[slug]/page';
import { PageHero } from '@/components/Marketing';
import { NotFoundSignal } from './stubs/navigation';

function Missing({ path }: { path: string }) {
  const known = path.startsWith('/trees/');
  return (
    <main className="mk">
      <PageHero
        title={known ? 'That tree is not here.' : 'Not part of this preview.'}
        lead={
          known
            ? 'No family is shared at that address.'
            : 'This page needs the full platform. The preview covers the home page, the product pages and every shared family tree.'
        }
      />
      <p className="mk-prose">
        <a href="#/">Back to the home page</a> · <a href="#/trees">Browse the shared trees</a>
      </p>
    </main>
  );
}

async function render(path: string): Promise<ReactElement> {
  try {
    if (path === '/') return await Home();
    if (path === '/features') return await FeaturesPage();
    if (path === '/about') return await AboutPage();
    if (path === '/security') return SecurityPage();
    if (path === '/trees') return await TreesPage();
    const person = path.match(/^\/trees\/([^/]+)\/people\/([^/]+)$/);
    if (person)
      return await PublicPersonPage({
        params: Promise.resolve({ slug: person[1]!, handle: person[2]! }),
      });
    const tree = path.match(/^\/trees\/([^/]+)$/);
    if (tree) {
      const query = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
      return await PublicTreePage({
        params: Promise.resolve({ slug: tree[1]! }),
        searchParams: Promise.resolve({ person: query.get('person') ?? undefined }),
      });
    }
  } catch (error) {
    if (!(error instanceof NotFoundSignal)) throw error;
  }
  return <Missing path={path} />;
}

export function SitePage({ path }: { path: string }) {
  const [page, setPage] = useState<{ path: string; element: ReactElement } | null>(null);
  useEffect(() => {
    let current = true;
    void render(path).then((element) => {
      if (!current) return;
      setPage({ path, element });
      window.scrollTo(0, 0);
    });
    return () => {
      current = false;
    };
  }, [path]);
  return page?.path === path ? page.element : null;
}
