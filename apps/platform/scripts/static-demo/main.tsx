/** Server-free showcase of the tree, relatives and profiles, using fictional data. */
import './service';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FamilyTable } from '@/components/FamilyTable';
import { ShradhCalendar } from '@/components/ShradhCalendar';
import { FamilyTreeCanvas } from '@/components/FamilyTreeCanvas';
import { LineageDirectory } from '@/components/LineageDirectory';
import { PersonProfile } from '@/components/PersonProfile';
import { RelativeFinder } from '@/components/RelativeFinder';
import { bestStart } from '@/components/useFamilyData';
import { PublicTreeShowcase } from '@/components/PublicTreeShowcase';
import { topSurnames } from '@/lib/public-trees/redact';
import { TREES, profilePhotos, random, treeOf } from './generate';

const TOTAL = TREES.reduce((sum, tree) => sum + tree.people.length, 0);
const starts = new Map<string, string>();
/** A well-connected person to open each family on. */
function startOf(tree: (typeof TREES)[number]) {
  const start = starts.get(tree.id) ?? bestStart(tree.people, tree.families);
  starts.set(tree.id, start);
  return start;
}

const portraitsOf = new Map<string, Record<string, string>>();
function portraits(tree: (typeof TREES)[number]) {
  const found =
    portraitsOf.get(tree.id) ??
    Object.fromEntries(
      tree.people.map((person) => [
        person.handle,
        `/api/trees/${tree.id}/media/${profilePhotos(person)[0]!.handle}/thumbnail`,
      ]),
    );
  portraitsOf.set(tree.id, found);
  return found;
}

/**
 * Every demo family counts as shared. The largest five are ranked by size and five others are
 * drawn at random, the same way each time, to stand in for the ones the platform team features.
 */
const SHARED = TREES.map((tree) => ({
  slug: startOf(tree),
  name: tree.name,
  tagline: tree.tradition.title,
  named: tree.people.length,
  surnames: topSurnames(tree.people.map((person) => ({ ...person, private: false })) as never),
  featured: false,
}));
const BIGGEST = [...SHARED].sort((a, b) => b.named - a.named).slice(0, 5);
const draw = random('featured-families');
const FEATURED = SHARED.map((card) => ({ card, key: draw() }))
  .sort((a, b) => a.key - b.key)
  .slice(0, 5)
  .map(({ card }) => ({ ...card, featured: true }));

const VIEWS = [
  ['tree', 'Family tree', 'See your ', 'family tree.'],
  ['relatives', 'Relatives', 'Find your ', 'relatives.'],
  ['table', 'Table', '', ''],
  ['shradh', 'Shradh calendar', '', ''],
  ['profile', 'Profile', '', ''],
  ['directory', 'Lineage directory', '', ''],
] as const;
type View = (typeof VIEWS)[number][0];

function route() {
  const [, view, person] = window.location.hash.split('/');
  return {
    view: (VIEWS.some(([key]) => key === view) ? view : 'tree') as View,
    focus: treeOf(person ?? '')?.byHandle.has(person!) ? person! : startOf(TREES[0]!),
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
  const tree = treeOf(focus)!;
  const props = {
    people: tree.people,
    families: tree.families,
    focus,
    onFocus: (person: string) => go(view, person),
    profileHref: (person: string) => `#/profile/${person}`,
  };
  const [, , before, heading] = VIEWS.find(([key]) => key === view)!;
  return (
    <main className="workspace archive-workspace static-demo">
      <p className="static-demo__notice">
        Interactive preview: {TREES.length} fictional families and {TOTAL.toLocaleString('en')}{' '}
        profiles. Edits and likes stay in this tab. Sign-in, privacy between members and uploads
        need the full platform:{' '}
        <a href="https://github.com/Kinggomzy/heritage-tree-preview">source and setup</a>.
      </p>
      <div className="static-demo__showcase">
        <PublicTreeShowcase featured={FEATURED} biggest={BIGGEST} />
      </div>
      <div className="auth-field static-demo__family">
        <label htmlFor="demo-family">Family tree</label>
        <select
          id="demo-family"
          value={tree.id}
          onChange={(event) =>
            go(view, startOf(TREES.find((item) => item.id === event.target.value)!))
          }
        >
          {TREES.map((item) => (
            <option value={item.id} key={item.id}>
              {item.tradition.title}: {item.name} ({item.people.length} people)
            </option>
          ))}
        </select>
      </div>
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
      {view === 'tree' && <FamilyTreeCanvas key={tree.id} {...props} portraits={portraits(tree)} />}
      {view === 'relatives' && <RelativeFinder key={tree.id} {...props} />}
      {view === 'profile' && <PersonProfile key={focus} treeId={tree.id} handle={focus} />}
      {view === 'table' && <FamilyTable key={tree.id} treeId={tree.id} />}
      {view === 'shradh' && <ShradhCalendar key={tree.id} treeId={tree.id} />}
      {view === 'directory' && <LineageDirectory key={tree.id} treeId={tree.id} />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
