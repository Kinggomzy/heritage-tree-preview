/** Server-free showcase of the tree, relatives and profiles, using fictional data. */
import './service';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FamilyTreeCanvas } from '@/components/FamilyTreeCanvas';
import { LineageDirectory } from '@/components/LineageDirectory';
import { PersonProfile } from '@/components/PersonProfile';
import { RelativeFinder } from '@/components/RelativeFinder';
import { bestStart } from '@/components/useFamilyData';
import data from './data.json';

// Open on someone with family details, so the profile has something to show.
const detailed = (handle: string) =>
  (data.profiles as Record<string, { entries: unknown[] }>)[handle]?.entries.length > 0;
const best = bestStart(data.people, data.families);
const start = detailed(best)
  ? best
  : (data.people.find((item) => detailed(item.handle))?.handle ?? best);

const VIEWS = [
  ['tree', 'Family tree', 'See your ', 'family tree.'],
  ['relatives', 'Relatives', 'Find your ', 'relatives.'],
  ['profile', 'Profile', '', ''],
  ['directory', 'Lineage directory', '', ''],
] as const;
type View = (typeof VIEWS)[number][0];

function route() {
  const [, view, person] = window.location.hash.split('/');
  return {
    view: (VIEWS.some(([key]) => key === view) ? view : 'tree') as View,
    focus: data.people.some((item) => item.handle === person) ? person : start,
  };
}

function Demo() {
  const [{ view, focus }, setRoute] = useState(route);
  useEffect(() => {
    const follow = () => {
      setRoute(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const go = (next: View, person: string) => {
    window.history.pushState(null, '', `#/${next}/${person}`);
    setRoute(route());
  };
  const props = {
    people: data.people,
    families: data.families,
    focus,
    onFocus: (person: string) => go(view, person),
    profileHref: (person: string) => `#/profile/${person}`,
  };
  const [, , before, heading] = VIEWS.find(([key]) => key === view)!;
  return (
    <main className="workspace archive-workspace static-demo">
      <p className="static-demo__notice">
        Interactive preview with a fictional family. Edits and likes stay in this tab. Sign-in,
        privacy between members and uploads need the full platform:{' '}
        <a href="https://github.com/Kinggomzy/heritage-tree-preview">source and setup</a>.
      </p>
      {heading && (
        <h1 className="workspace__title">
          {before}
          <em>{heading}</em>
        </h1>
      )}
      <nav className="archive-inline-actions" aria-label="Views">
        {VIEWS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`archive-action${view === key ? '' : ' archive-action--outline'}`}
            aria-pressed={view === key}
            onClick={() => go(key, focus)}
          >
            {label}
          </button>
        ))}
      </nav>
      {view === 'tree' && <FamilyTreeCanvas {...props} />}
      {view === 'relatives' && <RelativeFinder {...props} />}
      {view === 'profile' && <PersonProfile key={focus} treeId="demo" handle={focus} />}
      {view === 'directory' && <LineageDirectory treeId="demo" />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
