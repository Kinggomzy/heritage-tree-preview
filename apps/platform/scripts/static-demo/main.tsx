/** Server-free showcase of the family tree and relative finder, using fictional data. */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FamilyTreeCanvas } from '@/components/FamilyTreeCanvas';
import { RelativeFinder } from '@/components/RelativeFinder';
import { bestStart } from '@/components/useFamilyData';
import data from './data.json';

const start = bestStart(data.people, data.families);

function Demo() {
  const [view, setView] = useState<'tree' | 'relatives'>('tree');
  const [focus, setFocus] = useState(start);
  const props = { people: data.people, families: data.families, focus, onFocus: setFocus };
  return (
    <main className="workspace archive-workspace static-demo">
      <p className="static-demo__notice">
        Interactive preview with a fictional family. Sign-in, editing and uploads need the full
        platform, which runs on your own machine:{' '}
        <a href="https://github.com/Kinggomzy/heritage-tree-preview">source and setup</a>.
      </p>
      <h1 className="workspace__title">
        {view === 'tree' ? 'See your ' : 'Find your '}
        <em>{view === 'tree' ? 'family tree.' : 'relatives.'}</em>
      </h1>
      <nav className="archive-inline-actions" aria-label="Views">
        {(
          [
            ['tree', 'Family tree'],
            ['relatives', 'Relatives'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`archive-action${view === key ? '' : ' archive-action--outline'}`}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {view === 'tree' ? <FamilyTreeCanvas {...props} /> : <RelativeFinder {...props} />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
