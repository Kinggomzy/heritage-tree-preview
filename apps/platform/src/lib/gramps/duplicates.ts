import { createHash, randomUUID } from 'node:crypto';
import { getPayload } from 'payload';
import config from '../../../payload.config';
import { withAdvisoryLock } from '@/lib/auth/advisory-lock';
import { assertTreeCapability, hasTreeCapability } from '@/lib/auth/capabilities';
import type { TreeAccess } from './broker';
import type { GenealogyOperations } from './operations';
import { canReadRecord, visibleRecords } from './privacy';
import { openTreeCredential, sealTreeCredential } from './credentials';
import { recordVersion } from './record-version';
import type { GenealogyDate } from './dates';
import type {
  DuplicatePerson,
  DuplicateCandidate,
  MergePersonReview,
  MergeReview,
} from './duplicate-types';

type NativePerson = Record<string, unknown> & {
  handle: string;
  primary_name?: { first_name?: string; surname_list?: Array<{ surname?: string }> };
  alternate_names?: Array<{ first_name?: string; surname_list?: Array<{ surname?: string }> }>;
  event_ref_list?: Array<{ ref?: string }>;
  birth_ref_index?: number;
  death_ref_index?: number;
};
type Ticket = {
  purpose: 'person-merge-review-v1';
  treeId: string;
  userId: string;
  primaryHandle: string;
  duplicateHandle: string;
  primaryVersion: string;
  duplicateVersion: string;
  expires: number;
  nonce: string;
};
export class MergeReviewError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const nameOf = (name: NativePerson['primary_name']) =>
  [name?.first_name, ...(name?.surname_list || []).map((item) => item.surname)]
    .filter(Boolean)
    .join(' ')
    .trim() || 'Unnamed person';
function summary(person: NativePerson): DuplicatePerson {
  return {
    handle: person.handle,
    name: nameOf(person.primary_name),
    reference: typeof person.gramps_id === 'string' ? person.gramps_id : person.handle,
    private: person.private === true,
  };
}
export async function duplicateCandidates(operations: GenealogyOperations, access: TreeAccess) {
  const people = visibleRecords(access.role, await operations.listPeople(access)) as NativePerson[];
  const groups = new Map<string, NativePerson[]>();
  for (const person of people) {
    const name = nameOf(person.primary_name);
    if (
      !person.primary_name?.first_name?.trim() &&
      !person.primary_name?.surname_list?.some((item) => item.surname?.trim())
    )
      continue;
    const key = name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
    groups.set(key, [...(groups.get(key) || []), person]);
  }
  const candidates: DuplicateCandidate[] = [...groups.entries()]
    .filter(([, people]) => people.length > 1)
    .map(([name, people]) => ({
      name,
      key: recordVersion(people.map((p) => p.handle).sort()),
      people: people.map(summary),
    }));
  return {
    candidates,
    canMerge: hasTreeCapability(access.role, 'delete'),
    heuristic: 'exact-normalized-primary-name',
  };
}
async function pair(
  operations: GenealogyOperations,
  access: TreeAccess,
  primary: string,
  duplicate: string,
) {
  if (
    !primary ||
    !duplicate ||
    primary === duplicate ||
    primary.length > 128 ||
    duplicate.length > 128
  )
    throw new MergeReviewError(422, 'Choose two different person records.');
  const people = await Promise.all([
    operations.getPerson(access, primary),
    operations.getPerson(access, duplicate),
  ]);
  if (people.some((person) => !canReadRecord(access.role, person)))
    throw new MergeReviewError(404, 'A selected person is no longer available.');
  return people as NativePerson[];
}
async function comparison(
  operations: GenealogyOperations,
  access: TreeAccess,
  person: NativePerson,
): Promise<MergePersonReview> {
  async function eventDate(index: number | undefined) {
    const ref =
      typeof index === 'number' && index >= 0 ? person.event_ref_list?.[index]?.ref : undefined;
    if (!ref) return undefined;
    try {
      const event = await operations.getEvent(access, ref);
      return canReadRecord(access.role, event)
        ? (event.date as GenealogyDate | undefined)
        : undefined;
    } catch (error) {
      if (error instanceof Error && error.message === 'Gramps request failed: 404')
        return undefined;
      throw error;
    }
  }
  const count = (key: string) => (Array.isArray(person[key]) ? person[key].length : 0);
  const [birth, death] = await Promise.all([
    eventDate(person.birth_ref_index),
    eventDate(person.death_ref_index),
  ]);
  return {
    ...summary(person),
    birth,
    death,
    alternateNames: (person.alternate_names || []).map(nameOf),
    families: count('family_list'),
    parentFamilies: count('parent_family_list'),
    media: count('media_list'),
    notes: count('note_list'),
    citations: count('citation_list'),
  };
}
export async function reviewPersonMerge(
  operations: GenealogyOperations,
  access: TreeAccess,
  primaryHandle: string,
  duplicateHandle: string,
): Promise<MergeReview> {
  const [primary, duplicate] = await pair(operations, access, primaryHandle, duplicateHandle);
  const [primaryReview, duplicateReview] = await Promise.all([
    comparison(operations, access, primary),
    comparison(operations, access, duplicate),
  ]);
  const canMerge = hasTreeCapability(access.role, 'delete');
  const ticket = canMerge
    ? sealTreeCredential(
        JSON.stringify({
          purpose: 'person-merge-review-v1',
          treeId: access.productTreeId,
          userId: access.userId,
          primaryHandle,
          duplicateHandle,
          primaryVersion: recordVersion(primary),
          duplicateVersion: recordVersion(duplicate),
          expires: Date.now() + 10 * 60_000,
          nonce: randomUUID(),
        } satisfies Ticket),
      )
    : undefined;
  return { primary: primaryReview, duplicate: duplicateReview, canMerge, ticket };
}
export async function submitPersonMerge(
  operations: GenealogyOperations,
  access: TreeAccess,
  value: string,
) {
  assertTreeCapability(access.role, 'delete');
  let ticket: Ticket;
  try {
    ticket = JSON.parse(openTreeCredential(value));
    if (
      ticket.purpose !== 'person-merge-review-v1' ||
      ticket.treeId !== access.productTreeId ||
      ticket.userId !== access.userId ||
      !Number.isFinite(ticket.expires) ||
      ticket.expires < Date.now() ||
      !/^[a-f0-9-]{36}$/.test(ticket.nonce) ||
      !/^[a-f0-9]{64}$/.test(ticket.primaryVersion) ||
      !/^[a-f0-9]{64}$/.test(ticket.duplicateVersion)
    )
      throw new Error();
  } catch {
    throw new MergeReviewError(
      409,
      'This merge review expired or is invalid. Reopen the comparison.',
    );
  }
  return withAdvisoryLock(`person-merge:${access.productTreeId}`, 'MERGE_BUSY', async () => {
    const payload = await getPayload({ config });
    const key = createHash('sha256').update(value).digest('hex');
    const existing = await payload.find({
      collection: 'merge-operations',
      where: { key: { equals: key } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0])
      return { state: existing.docs[0].state, primaryHandle: ticket.primaryHandle };
    const unresolved = await payload.find({
      collection: 'merge-operations',
      where: {
        and: [
          { treeId: { equals: access.productTreeId } },
          {
            or: [
              { primaryHandle: { in: [ticket.primaryHandle, ticket.duplicateHandle] } },
              { duplicateHandle: { in: [ticket.primaryHandle, ticket.duplicateHandle] } },
            ],
          },
          { state: { in: ['dispatching', 'uncertain'] } },
        ],
      },
      limit: 1,
      overrideAccess: true,
    });
    if (unresolved.docs.length)
      throw new MergeReviewError(
        409,
        'An earlier merge involving these records needs administrator review. Do not submit it again.',
      );
    const [primary, duplicate] = await pair(
      operations,
      access,
      ticket.primaryHandle,
      ticket.duplicateHandle,
    );
    if (
      recordVersion(primary) !== ticket.primaryVersion ||
      recordVersion(duplicate) !== ticket.duplicateVersion
    )
      throw new MergeReviewError(
        409,
        'A person changed after this comparison. Refresh and review both records again.',
      );
    const receipt = await payload.create({
      collection: 'merge-operations',
      overrideAccess: true,
      data: {
        key,
        treeId: access.productTreeId,
        actorUserId: access.userId,
        primaryHandle: ticket.primaryHandle,
        duplicateHandle: ticket.duplicateHandle,
        state: 'dispatching',
      },
    });
    let state: 'complete' | 'uncertain' | 'rejected' = 'uncertain';
    try {
      await operations.mergeRecords(access, 'person', ticket.primaryHandle, ticket.duplicateHandle);
      state = 'complete';
    } catch (error) {
      if (
        error instanceof Error &&
        /Gramps request failed: (400|401|403|404|409|422)$/.test(error.message)
      )
        state = 'rejected';
      else console.error('Person merge outcome needs review', error);
    }
    await payload.update({
      collection: 'merge-operations',
      id: receipt.id,
      overrideAccess: true,
      data: { state },
    });
    return { state, primaryHandle: ticket.primaryHandle };
  });
}
