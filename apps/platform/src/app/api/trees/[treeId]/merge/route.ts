import { NextResponse } from 'next/server';

import { assertTreeCapability } from '@/lib/auth/capabilities';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { visibleRecords } from '@/lib/gramps/privacy';
import { personName } from '@/lib/kinship';
import { SCOPES, type Scope } from '@/lib/merge/plan';
import {
  MergeError,
  accept,
  approve,
  ask,
  cancel,
  offer,
  requestsFor,
  review,
  run,
} from '@/lib/merge/server';
import type { MergeData } from '@/lib/merge/types';
import { profileFailure } from '@/lib/profile/failure';
import { operationsFor } from '@/lib/profile/server';

type RouteContext = { params: Promise<{ treeId: string }> };

async function open(context: RouteContext) {
  const access = await resolveTreeAccess((await context.params).treeId);
  // Merging moves whole families, so it is for the tree's owner and administrators.
  assertTreeCapability(access.role, 'administer');
  return access;
}

function failure(error: unknown) {
  if (error instanceof MergeError)
    return NextResponse.json({ error: error.message }, { status: 409 });
  if (error instanceof Error && error.message.includes('role cannot'))
    return NextResponse.json(
      { error: 'Only the tree owner or an administrator can merge trees.' },
      { status: 403 },
    );
  if (error instanceof Error && /Gramps request failed: 429/.test(error.message))
    return NextResponse.json(
      { error: 'The backup limit was reached. Wait a minute and try again.' },
      { status: 429 },
    );
  return profileFailure(error);
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const access = await open(context);
    const [requests, people] = await Promise.all([
      requestsFor(access.productTreeId),
      operationsFor(access).listPeople(access),
    ]);
    return NextResponse.json(
      {
        requests: requests.map((item) => ({
          id: item.id,
          giving: item.sourceTreeId === access.productTreeId,
          status: item.status,
          scope: item.scope.kind,
          result: item.result ?? null,
          expiresAt: item.expiresAt,
        })),
        people: visibleRecords(access.role, people)
          .map((person) => ({
            handle: String(person.handle),
            name: personName(person as never),
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      } satisfies Record<keyof MergeData, unknown>,
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const access = await open(context);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ error: 'Unknown action.' }, { status: 422 });
    const action = body.action;
    const id = Number(body.id);
    if (action === 'offer') {
      const kind = String(body.scope) as Scope['kind'];
      const person = typeof body.person === 'string' ? body.person : '';
      const depth = Number(body.depth ?? 10);
      if (!(kind in SCOPES) || (kind !== 'all' && !person) || !(depth >= 1 && depth <= 20))
        return NextResponse.json({ error: 'Choose what to share.' }, { status: 422 });
      const code = await offer(access, {
        kind,
        person: kind === 'all' ? undefined : person,
        depth: Math.floor(depth),
        includePrivate: body.includePrivate === true,
      });
      return NextResponse.json({ code }, { status: 201 });
    }
    if (action === 'accept')
      return NextResponse.json(await accept(access, String(body.code ?? '')));
    if (action === 'ask') {
      const matches = (Array.isArray(body.matches) ? body.matches : [])
        .map((item: { source?: unknown; target?: unknown }) => ({
          source: String(item?.source ?? ''),
          target: String(item?.target ?? ''),
        }))
        .filter((item) => item.source && item.target);
      if (new Set(matches.map((item) => item.target)).size !== matches.length)
        return NextResponse.json(
          { error: 'Each person here can be matched only once.' },
          { status: 422 },
        );
      await ask(access, id, matches);
      return NextResponse.json({ saved: true });
    }
    if (action === 'review') return NextResponse.json(await review(access, id));
    if (action === 'run') return NextResponse.json(await run(access, id));
    if (action === 'approve') await approve(access, id);
    else if (action === 'cancel') await cancel(access, id);
    else return NextResponse.json({ error: 'Unknown action.' }, { status: 422 });
    return NextResponse.json({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
