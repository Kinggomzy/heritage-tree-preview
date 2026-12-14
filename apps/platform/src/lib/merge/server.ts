/** Two-sided consent for copying people from one tree into another. */
import { createHash, randomBytes } from 'node:crypto';
import { getPayload, type Where } from 'payload';
import config from '../../../payload.config';
import type { ResolvedTreeAccess } from '@/lib/auth/tree-access';
import type { TreeAccess } from '@/lib/gramps/broker';
import type { GenealogyOperations } from '@/lib/gramps/operations';
import { serviceOperations, type ServiceTree } from '@/lib/gramps/tree-service';
import { operationsFor, profileRows, saveProfile } from '@/lib/profile/server';
import { entrySection, sectionLevel } from '@/lib/profile/visibility';
import {
  planMerge,
  scopeHandles,
  suggestMatches,
  summarise,
  type MergeEvent,
  type MergeFamily,
  type MergePerson,
  type MergePlace,
  type Scope,
} from './plan';
import type { MergePreview, MergeReview } from './types';

export type Match = { source: string; target: string };
export type MergeRequest = {
  id: number;
  sourceTreeId: string;
  targetTreeId?: string | null;
  status: 'offered' | 'requested' | 'approved' | 'merging' | 'merged' | 'cancelled';
  scope: Scope;
  matches?: Match[] | null;
  result?: Record<string, unknown> | null;
  expiresAt: string;
};

export class MergeError extends Error {}

const DAYS = 7;
const hash = (code: string) =>
  createHash('sha256')
    .update(code.replace(/[^a-z0-9]/gi, '').toUpperCase())
    .digest('hex');

async function find(where: Where) {
  const payload = await getPayload({ config });
  const found = await payload.find({
    collection: 'merge-requests',
    where,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    sort: '-createdAt',
  });
  return found.docs as unknown as MergeRequest[];
}

/** Moves a request on only if it is still where the caller expects it to be. */
async function move(id: number, from: MergeRequest['status'][], data: Record<string, unknown>) {
  const payload = await getPayload({ config });
  const result = await payload.update({
    collection: 'merge-requests',
    where: { and: [{ id: { equals: id } }, { status: { in: from } }] },
    data,
    overrideAccess: true,
  });
  if (!result.docs.length) throw new MergeError('This request has changed. Reload the page.');
}

export const requestsFor = (treeId: string) =>
  find({ or: [{ sourceTreeId: { equals: treeId } }, { targetTreeId: { equals: treeId } }] });

async function own(treeId: string, id: number) {
  const [request] = await find({ id: { equals: id } });
  if (!request || (request.sourceTreeId !== treeId && request.targetTreeId !== treeId))
    throw new MergeError('This request is unavailable.');
  return request;
}

export async function offer(access: ResolvedTreeAccess, scope: Scope) {
  const code = randomBytes(6).toString('hex').toUpperCase().match(/.{4}/g)!.join('-');
  const payload = await getPayload({ config });
  await payload.create({
    collection: 'merge-requests',
    data: {
      sourceTreeId: access.productTreeId,
      codeHash: hash(code),
      status: 'offered',
      scope,
      offeredBy: access.userId,
      expiresAt: new Date(Date.now() + DAYS * 86_400_000).toISOString(),
    },
    overrideAccess: true,
  });
  return code;
}

async function read(operations: GenealogyOperations, access: TreeAccess) {
  const [people, families, events, places] = await Promise.all([
    operations.listPeople(access),
    operations.listFamilies(access),
    operations.listEvents(access),
    operations.listPlaces(access),
  ]);
  const map = <T extends { handle: string }>(items: unknown) =>
    new Map((items as T[]).map((item) => [item.handle, item]));
  return {
    people: people as unknown as MergePerson[],
    families: families as unknown as MergeFamily[],
    events: map<MergeEvent>(events),
    places: map<MergePlace>(places),
  };
}

/** The other tree of a request, read with its own service account. */
async function otherTree(treeId: string) {
  const payload = await getPayload({ config });
  const tree = await payload
    .findByID({ collection: 'family-trees', id: treeId, overrideAccess: true })
    .catch(() => null);
  if (!tree || tree.status !== 'active') throw new MergeError('The other tree is unavailable.');
  const { access, operations } = serviceOperations(tree as unknown as ServiceTree, treeId);
  return {
    name: String((tree as { name?: unknown }).name ?? 'Family tree'),
    ...(await read(operations, access)),
  };
}

/** What the receiving tree would take in, with likely matches to confirm. */
async function preview(access: ResolvedTreeAccess, request: MergeRequest): Promise<MergePreview> {
  const [source, target] = await Promise.all([
    otherTree(request.sourceTreeId),
    read(operationsFor(access), access),
  ]);
  const included = scopeHandles(source.people, source.families, request.scope);
  const people = source.people.filter((person) => included.has(person.handle));
  return {
    id: request.id,
    from: source.name,
    people: people.map((person) => summarise(person, source.events)),
    existing: target.people.map((person) => summarise(person, target.events)),
    matches: suggestMatches(people, source.events, target.people, target.events),
  };
}

/** The receiving tree's administrator enters the code they were given. */
export async function accept(access: ResolvedTreeAccess, code: string) {
  const [request] = await find({ codeHash: { equals: hash(code) } });
  const mine = request?.targetTreeId === access.productTreeId;
  if (
    !request ||
    !(request.status === 'offered' || (request.status === 'requested' && mine)) ||
    Date.parse(request.expiresAt) < Date.now()
  )
    throw new MergeError('That code is not valid. Ask for a new one.');
  if (request.sourceTreeId === access.productTreeId)
    throw new MergeError('Give this code to the administrator of the other tree.');
  const result = await preview(access, request);
  await move(request.id, ['offered', 'requested'], {
    targetTreeId: access.productTreeId,
    requestedBy: access.userId,
  });
  return result;
}

export async function ask(access: ResolvedTreeAccess, id: number, matches: Match[]) {
  const request = await own(access.productTreeId, id);
  if (request.targetTreeId !== access.productTreeId)
    throw new MergeError('Only the receiving tree can ask for approval.');
  await move(id, ['offered', 'requested'], { status: 'requested', matches });
}

/** The giving tree's administrator checks who is being linked before anything is copied. */
export async function review(access: ResolvedTreeAccess, id: number): Promise<MergeReview> {
  const request = await own(access.productTreeId, id);
  if (request.sourceTreeId !== access.productTreeId || !request.targetTreeId)
    throw new MergeError('Only the giving tree can review this.');
  const [source, target] = await Promise.all([
    read(operationsFor(access), access),
    otherTree(request.targetTreeId),
  ]);
  const byHandle = (people: MergePerson[], events: Map<string, MergeEvent>) =>
    new Map(people.map((person) => [person.handle, summarise(person, events)]));
  const given = byHandle(source.people, source.events);
  const taken = byHandle(target.people, target.events);
  return {
    into: target.name,
    people: scopeHandles(source.people, source.families, request.scope).size,
    matches: (request.matches ?? []).flatMap((match) => {
      const [from, to] = [given.get(match.source), taken.get(match.target)];
      return from && to ? [{ from, to }] : [];
    }),
  };
}

export async function approve(access: ResolvedTreeAccess, id: number) {
  const request = await own(access.productTreeId, id);
  if (request.sourceTreeId !== access.productTreeId)
    throw new MergeError('Only the giving tree can approve.');
  await move(id, ['requested'], { status: 'approved', approvedBy: access.userId });
}

export async function cancel(access: ResolvedTreeAccess, id: number) {
  await own(access.productTreeId, id);
  await move(id, ['offered', 'requested', 'approved'], { status: 'cancelled' });
}

export async function run(access: ResolvedTreeAccess, id: number) {
  const request = await own(access.productTreeId, id);
  if (request.targetTreeId !== access.productTreeId)
    throw new MergeError('Only the receiving tree can run the merge.');
  await move(id, ['approved'], { status: 'merging' });
  let written = false;
  try {
    const operations = operationsFor(access);
    const [source, target] = await Promise.all([
      otherTree(request.sourceTreeId),
      read(operations, access),
    ]);
    const plan = planMerge(
      source,
      target,
      scopeHandles(source.people, source.families, request.scope),
      request.matches ?? [],
      request.scope.includePrivate,
      () => randomBytes(12).toString('hex'),
    );
    // A recovery point comes first; without one nothing is changed.
    await operations.createBackup(access);
    written = true;
    await operations.addObjects(access, plan.objects);
    for (const update of plan.childUpdates) {
      let family = await operations.getFamily(access, update.family);
      for (const child of update.children)
        family = await operations.linkChild(access, family, child);
    }
    for (const update of plan.personUpdates) {
      const person = (await operations.getPerson(access, update.handle)) as unknown as MergePerson;
      const join = (current: string[] | undefined, extra: string[]) => [
        ...new Set([...(current ?? []), ...extra]),
      ];
      await operations.updatePerson(access, update.handle, {
        ...person,
        family_list: join(person.family_list, update.spouseIn),
        parent_family_list: join(person.parent_family_list, update.childIn),
      });
    }
    // Only what every member of the other tree could see travels with a person.
    const rows = await profileRows(request.sourceTreeId);
    for (const { from, to } of plan.profiles) {
      const row = rows.find((item) => item.personHandle === from);
      const entries = (row?.entries ?? []).filter(
        (entry) =>
          (entry.level ?? sectionLevel(row!.privacy ?? {}, entrySection(entry))) === 'tree' &&
          entry.key !== 'marriageGotra' &&
          entry.key !== 'marriageDate',
      );
      if (entries.length) await saveProfile(access.productTreeId, to, { entries });
    }
    const result = { ...plan.counts, conflicts: plan.conflicts };
    await move(id, ['merging'], { status: 'merged', result });
    return result;
  } catch (error) {
    // Untouched requests can be retried. After a partial write the backup is the way back.
    await move(id, ['merging'], {
      status: written ? 'cancelled' : 'approved',
      result: written ? { failed: true } : null,
    });
    throw error;
  }
}
