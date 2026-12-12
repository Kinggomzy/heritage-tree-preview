'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FamilyTreeCanvas } from '@/components/FamilyTreeCanvas';
import { RelativeFinder } from '@/components/RelativeFinder';
import { Icon } from '@/components/icons';
import { useFamilyData } from '@/components/useFamilyData';

export function FamilyTreeExplorer({
  treeId,
  initialPerson = '',
  view = 'tree',
}: {
  treeId: string;
  initialPerson?: string;
  view?: 'tree' | 'relatives';
}) {
  const { people, families, focus, choose, error, loading, retry } = useFamilyData(
    treeId,
    initialPerson,
  );
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  // Pictures arrive after the tree; without them each card shows the person's initial.
  useEffect(() => {
    if (view !== 'tree') return;
    const controller = new AbortController();
    const api = `/api/trees/${encodeURIComponent(treeId)}`;
    void fetch(`${api}/portraits`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { portraits: {} }))
      .then((body: { portraits: Record<string, string> }) =>
        setPortraits(
          Object.fromEntries(
            Object.entries(body.portraits).map(([person, photo]) => [
              person,
              `${api}/media/${encodeURIComponent(photo)}/file`,
            ]),
          ),
        ),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [treeId, view]);
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  const profile = (handle: string) => `${base}/people/${encodeURIComponent(handle)}`;
  const other = view === 'tree' ? 'relatives' : 'chart';
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`${base}/tree`}>Workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{view === 'tree' ? 'Family tree' : 'Relatives'}</span>
      </nav>
      <h1 className="workspace__title">
        {view === 'tree' ? (
          <>
            See your <em>family tree.</em>
          </>
        ) : (
          <>
            Find your <em>relatives.</em>
          </>
        )}
      </h1>
      {loading ? (
        <p className="archive-profile-loading" role="status">
          Gathering the family…
        </p>
      ) : error ? (
        <section className="archive-empty" data-glow>
          <p role="alert">{error}</p>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </section>
      ) : !people.length ? (
        <section className="archive-empty" data-glow>
          <Icon name="tree" size={22} />
          <h2>Start with one person</h2>
          <p>Your tree grows from the people and family connections you record.</p>
          <Link href={`${base}/people`}>Add the first person</Link>
        </section>
      ) : (
        <>
          <nav className="archive-inline-actions" aria-label="Family views">
            <Link
              className="archive-action archive-action--outline"
              href={`${base}/${other}?person=${encodeURIComponent(focus)}`}
            >
              {view === 'tree' ? 'List relatives' : 'Show tree'}
            </Link>
            {(['parent', 'spouse', 'child'] as const).map((connection) => (
              <Link
                className="archive-action archive-action--outline"
                key={connection}
                href={`${base}/families?person=${encodeURIComponent(focus)}&connection=${connection}#family-connection`}
              >
                Add {connection}
              </Link>
            ))}
          </nav>
          {view === 'tree' ? (
            <FamilyTreeCanvas
              people={people}
              families={families}
              focus={focus}
              onFocus={choose}
              profileHref={profile}
              portraits={portraits}
            />
          ) : (
            <RelativeFinder
              people={people}
              families={families}
              focus={focus}
              onFocus={choose}
              profileHref={profile}
            />
          )}
        </>
      )}
    </main>
  );
}
