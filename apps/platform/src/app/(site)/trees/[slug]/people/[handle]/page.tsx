import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icons';
import { loadPublicTree, type PublicTree } from '@/lib/public-trees/load';
import { personName, type KinPerson } from '@/lib/kinship';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string; handle: string }> };
type Shown = KinPerson & { placeholder?: boolean };

const year = (value?: number) => (value ? String(Math.floor(value / 10_000)) : '');

function lifespan(person: Shown) {
  const born = year(person.born);
  if (person.died === undefined) return born ? `Born ${born}` : '';
  return `${born || '?'} – ${year(person.died) || '?'}`;
}

/** Who is related to this person, as far as the public view shows them. */
function relatives(tree: PublicTree, handle: string) {
  const parents = new Set<string>();
  const partners = new Set<string>();
  const children = new Set<string>();
  const siblings = new Set<string>();
  for (const family of tree.families) {
    const kids = (family.child_ref_list ?? []).flatMap((child) => (child.ref ? [child.ref] : []));
    const mine = kids.includes(handle);
    const spouses = [family.father_handle, family.mother_handle].filter(Boolean) as string[];
    if (mine) {
      spouses.forEach((spouse) => parents.add(spouse));
      kids.forEach((kid) => kid !== handle && siblings.add(kid));
    }
    if (spouses.includes(handle)) {
      spouses.filter((spouse) => spouse !== handle).forEach((spouse) => partners.add(spouse));
      kids.forEach((kid) => children.add(kid));
    }
  }
  return { parents, partners, children, siblings };
}

async function find({ params }: Props) {
  const { slug, handle } = await params;
  const tree = await loadPublicTree(slug);
  const person = tree?.people.find((item) => item.handle === handle) as Shown | undefined;
  // A private member has no page of their own, so the address behaves as if it does not exist.
  if (!tree || !person || person.placeholder) return null;
  return { tree, person };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  return {
    title: found ? `${personName(found.person)} — ${found.tree.name}` : 'Family tree',
    robots: { index: false, follow: false },
  };
}

export default async function PublicPersonPage(props: Props) {
  const found = await find(props);
  if (!found) notFound();
  const { tree, person } = found;
  const kin = relatives(tree, person.handle);
  const byHandle = new Map(tree.people.map((item) => [item.handle, item as Shown]));
  const groups: Array<[string, Set<string>]> = [
    ['Parents', kin.parents],
    ['Partners', kin.partners],
    ['Children', kin.children],
    ['Siblings', kin.siblings],
  ];
  return (
    <main className="mk">
      <header className="mk-hero">
        <p className="public-crumbs">
          <Link href="/trees">Shared trees</Link> /{' '}
          <Link href={`/trees/${encodeURIComponent(tree.slug)}`}>{tree.name}</Link>
        </p>
        <h1 className="mk-hero__title">{personName(person)}</h1>
        {lifespan(person) && <p className="mk-hero__lead">{lifespan(person)}</p>}
      </header>
      <section className="public-kin" aria-label="Family">
        {groups
          .filter(([, handles]) => handles.size > 0)
          .map(([label, handles]) => (
            <div key={label} className="glow-card public-kin__group" data-glow>
              <h2>{label}</h2>
              <ul>
                {[...handles].map((handle) => {
                  const item = byHandle.get(handle);
                  if (!item) return null;
                  return (
                    <li key={handle}>
                      {item.placeholder ? (
                        <span>Private member</span>
                      ) : (
                        <Link
                          href={`/trees/${encodeURIComponent(tree.slug)}/people/${encodeURIComponent(handle)}`}
                        >
                          {personName(item)}
                        </Link>
                      )}
                      {!item.placeholder && lifespan(item) && <small>{lifespan(item)}</small>}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        {groups.every(([, handles]) => handles.size === 0) && (
          <p className="mk-prose">No relatives are shown for this person.</p>
        )}
      </section>
      <aside className="public-notice glow-card" data-glow>
        <Icon name="lock" size={22} />
        <div>
          <h2>Only what the family shares</h2>
          <p>
            This page shows a name, years and the family connections the owner chose to share.
            Stories, photographs and details stay private.
          </p>
        </div>
        <Link
          className="glow-button"
          href={`/trees/${encodeURIComponent(tree.slug)}?person=${encodeURIComponent(person.handle)}`}
        >
          See them in the tree <Icon name="arrow" size={18} />
        </Link>
      </aside>
    </main>
  );
}
