import { getPayload } from 'payload';
import config from '../../../payload.config';
import { serviceOperations, type ServiceTree } from '@/lib/gramps/tree-service';
import { withBirth, type NativeEvent, type NativePerson } from '@/lib/shradh/people';
import type { KinFamily } from '@/lib/kinship';
import {
  PUBLIC_LEVELS,
  publicView,
  topSurnames,
  type PublicLevel,
  type PublicPerson,
} from './redact';

export type PublicTree = {
  slug: string;
  name: string;
  tagline: string;
  /** People shown by name; private members are not counted. */
  named: number;
  surnames: string[];
  people: PublicPerson[];
  families: KinFamily[];
};
export type PublicCard = Omit<PublicTree, 'people' | 'families'> & { featured: boolean };

type TreeDoc = ServiceTree & {
  id: number | string;
  slug: string;
  name: string;
  publicListing?: {
    listed?: boolean | null;
    tagline?: string | null;
    featured?: boolean | null;
    featuredOrder?: number | null;
  } | null;
};

// Gramps edits show within a minute. Choices made here show at once, on every instance, because
// each entry remembers the version of the settings it was built from.
const TTL = 60_000;
type Entry = { at: number; stamp: string; tree: PublicTree };
const shared = globalThis as typeof globalThis & { __publicTrees?: Map<string, Entry> };
const cache = (shared.__publicTrees ??= new Map<string, Entry>());

/** Called after an owner or editor changes what is public, so the change shows at once. */
export function forgetPublicTree(treeId: string) {
  cache.delete(treeId);
}

export function isLevel(value: unknown): value is PublicLevel {
  return typeof value === 'string' && (PUBLIC_LEVELS as readonly string[]).includes(value);
}

async function publicity(treeId: string) {
  const payload = await getPayload({ config });
  const rows = await payload.find({
    collection: 'person-publicity',
    where: { treeId: { equals: treeId } },
    limit: 10_000,
    pagination: false,
    overrideAccess: true,
  });
  const levels = new Map<string, PublicLevel>();
  for (const row of rows.docs) if (isLevel(row.level)) levels.set(row.personHandle, row.level);
  const latest = rows.docs.reduce((best, row) => (row.updatedAt > best ? row.updatedAt : best), '');
  return { levels, stamp: `${rows.docs.length}:${latest}` };
}

export async function publicityFor(treeId: string): Promise<Map<string, PublicLevel>> {
  return (await publicity(treeId)).levels;
}

async function build(doc: TreeDoc): Promise<PublicTree> {
  const treeId = String(doc.id);
  const chosen = await publicity(treeId);
  const stamp = `${chosen.stamp}|${(doc as { updatedAt?: string }).updatedAt ?? ''}`;
  const hit = cache.get(treeId);
  if (hit && hit.stamp === stamp && Date.now() - hit.at < TTL) return hit.tree;
  const { access, operations } = serviceOperations(doc, treeId);
  const [people, events, families] = await Promise.all([
    operations.listPeople(access),
    operations.listEvents(access),
    operations.listFamilies(access),
  ]);
  // Private events never feed what the public sees, not even a year of death.
  const open = (events as unknown as Array<NativeEvent & { private?: boolean }>).filter(
    (event) => event.private !== true,
  );
  const view = publicView(
    withBirth(people as unknown as NativePerson[], open) as never,
    families as never,
    chosen.levels,
  );
  const tree: PublicTree = {
    slug: doc.slug,
    name: doc.name,
    tagline: doc.publicListing?.tagline?.trim() ?? '',
    named: view.named,
    surnames: topSurnames(view.people),
    people: view.people,
    families: view.families,
  };
  cache.set(treeId, { at: Date.now(), stamp, tree });
  return tree;
}

async function listedDocs(): Promise<TreeDoc[]> {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'family-trees',
    where: {
      and: [{ 'publicListing.listed': { equals: true } }, { status: { equals: 'active' } }],
    },
    limit: 200,
    pagination: false,
    overrideAccess: true,
  });
  return result.docs as unknown as TreeDoc[];
}

/** One listed tree, or null when it is missing, unlisted or not active. */
export async function loadPublicTree(slug: string): Promise<PublicTree | null> {
  const doc = (await listedDocs()).find((item) => item.slug === slug);
  if (!doc) return null;
  try {
    return await build(doc);
  } catch (error) {
    console.error('Public tree unavailable', slug, error);
    return null;
  }
}

const card = (tree: PublicTree, featured: boolean): PublicCard => ({
  slug: tree.slug,
  name: tree.name,
  tagline: tree.tagline,
  named: tree.named,
  surnames: tree.surnames,
  featured,
});

/** Cards for every listed tree that has someone to show, biggest first. */
export async function listPublicCards(): Promise<PublicCard[]> {
  const docs = await listedDocs();
  const built = await Promise.all(
    docs.map(async (doc) => {
      try {
        return card(await build(doc), doc.publicListing?.featured === true);
      } catch (error) {
        console.error('Public tree unavailable', doc.slug, error);
        return null;
      }
    }),
  );
  return built
    .filter((item): item is PublicCard => item !== null && item.named > 0)
    .sort((a, b) => b.named - a.named || a.name.localeCompare(b.name));
}

export async function homeShowcase() {
  try {
    const cards = await listPublicCards();
    const order = new Map(
      (await listedDocs()).map((doc) => [doc.slug, doc.publicListing?.featuredOrder ?? 1e6]),
    );
    return {
      featured: cards
        .filter((item) => item.featured)
        .sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0)),
      biggest: cards.slice(0, 5),
    };
  } catch (error) {
    console.error('Public trees unavailable', error);
    return { featured: [], biggest: [] };
  }
}
