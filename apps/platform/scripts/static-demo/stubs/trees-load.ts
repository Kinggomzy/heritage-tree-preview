import { publicView, topSurnames } from '@/lib/public-trees/redact';
import { TREES } from '../generate';

/** Every demo family is shared. People are shown the way the real pages show them. */
const years = (year?: number) => (year === undefined ? undefined : year * 10_000 + 101);
function build(tree: (typeof TREES)[number]) {
  const view = publicView(
    tree.people.map((person) => ({
      ...person,
      born: years(person.born),
      died: years(person.died),
    })) as never,
    tree.families as never,
  );
  return {
    slug: tree.id,
    name: tree.name,
    tagline: tree.tradition.title,
    named: view.named,
    surnames: topSurnames(view.people),
    people: view.people,
    families: view.families,
  };
}
const built = new Map(TREES.map((tree) => [tree.id, build(tree)]));

export const loadPublicTree = async (slug: string) => built.get(slug) ?? null;

export async function listPublicCards() {
  return [...built.values()]
    .map((tree) => ({
      slug: tree.slug,
      name: tree.name,
      tagline: tree.tagline,
      named: tree.named,
      surnames: tree.surnames,
      featured: false,
    }))
    .sort((a, b) => b.named - a.named);
}

/** The largest five, and five more drawn the same way every visit, to stand in for featured ones. */
export async function homeShowcase() {
  const cards = await listPublicCards();
  const featured = [...cards]
    .map((card, index) => ({ card, key: (index * 2654435761) % 4294967296 }))
    .sort((a, b) => a.key - b.key)
    .slice(0, 5)
    .map(({ card }) => ({ ...card, featured: true }));
  return { featured, biggest: cards.slice(0, 5) };
}
