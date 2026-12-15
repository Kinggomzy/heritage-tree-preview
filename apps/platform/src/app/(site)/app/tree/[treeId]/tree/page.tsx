import Link from 'next/link';
import { Icon, type IconName } from '@/components/icons';

type Tool = readonly [title: string, path: string, icon: IconName, hint: string];

const groups: ReadonlyArray<{ label: string; tools: readonly Tool[] }> = [
  {
    label: 'Build the family',
    tools: [
      ['Family tree', 'chart', 'tree', 'See everyone as a tree'],
      ['Table', 'list', 'doc', 'Everyone with key details'],
      ['Shradh calendar', 'shradh', 'spark', 'Remembrance dates and reminders'],
      ['Relatives', 'relatives', 'users', 'Filter by side and kind'],
      ['Lineage directory', 'community', 'search', 'Gotra, community, hometown'],
      ['Relationships', 'relationships', 'swap', 'How two people connect'],
      ['Fan chart', 'fan', 'fan', 'Ancestors in a circle'],
      ['People', 'people', 'person', 'Everyone in this tree'],
      ['Families', 'families', 'users', 'Parents and children'],
      ['Photos & documents', 'media', 'image', 'Images and scans'],
    ],
  },
  {
    label: 'Follow the evidence',
    tools: [
      ['Events', 'records/event', 'clock', 'Births, moves, milestones'],
      ['Places', 'records/place', 'pin', 'Where life happened'],
      ['Sources', 'records/source', 'doc', 'Where facts come from'],
      ['Citations', 'records/citation', 'quote', 'Facts linked to evidence'],
    ],
  },
  {
    label: 'Care for your archive',
    tools: [
      ['Members', 'members', 'mail', 'Invite and manage access'],
      ['Import & export', 'gedcom', 'upload', 'GEDCOM files'],
      ['Backups', 'backups', 'backup', 'Recovery points'],
      ['Merge trees', 'merge', 'swap', 'Join branches with consent'],
      ['Duplicate review', 'duplicates', 'copy', 'Possible same person'],
      ['Change history', 'history', 'history', 'What changed and when'],
      ['Public listing', 'public', 'users', 'Show your tree on the site'],
      ['Tree settings', 'settings', 'cog', 'Name and ownership'],
    ],
  },
];

export default async function TreeViewPage({ params }: { params: Promise<{ treeId: string }> }) {
  const { treeId } = await params;
  const base = `/app/tree/${encodeURIComponent(treeId)}`;
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href="/app/workspaces">My trees</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Workspace</span>
      </nav>
      <header className="tree-hero">
        <h1 className="workspace__title">
          Every life.
          <br />
          <em>A story to keep.</em>
        </h1>
        <div className="tree-hero__actions">
          <Link className="archive-action" href={`${base}/people`}>
            <Icon name="person" size={18} /> People
          </Link>
          <Link className="archive-action archive-action--outline" href={`${base}/search`}>
            <Icon name="search" size={18} /> Search
          </Link>
        </div>
      </header>
      {groups.map((group) => (
        <section className="archive-tool-section" key={group.label} aria-label={group.label}>
          <h2 className="tile-group__title">{group.label}</h2>
          <div className="tile-grid">
            {group.tools.map(([title, path, icon, hint]) => (
              <Link className="tile glow-card" data-glow href={`${base}/${path}`} key={path}>
                <span className="tile__icon">
                  <Icon name={icon} size={30} />
                </span>
                <span className="tile__label">{title}</span>
                <span className="tile__hint">{hint}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
