import { NextResponse } from 'next/server';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { SyncTokenGrampsBroker } from '@/lib/gramps/broker';
import { GenealogyOperations } from '@/lib/gramps/operations';
import {
  duplicateCandidates,
  reviewPersonMerge,
  submitPersonMerge,
  MergeReviewError,
} from '@/lib/gramps/duplicates';

type Context = { params: Promise<{ treeId: string }> };
function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
function failure(error: unknown) {
  if (error instanceof MergeReviewError) return json({ error: error.message }, error.status);
  const message = error instanceof Error ? error.message : '';
  if (message === 'AUTH_REQUIRED') return json({ error: 'Sign in to review duplicates.' }, 401);
  if (
    ['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(message) ||
    message.includes('role cannot')
  )
    return json({ error: 'Your current role does not permit this duplicate action.' }, 403);
  if (message === 'TREE_BROKER_NOT_READY')
    return json({ error: 'This tree is still being prepared.' }, 409);
  if (message === 'MERGE_BUSY')
    return json(
      { error: 'Another merge is running in this tree. Refresh before trying again.' },
      409,
    );
  if (message === 'Gramps request failed: 404')
    return json(
      { error: 'A selected record is no longer available. Refresh duplicate candidates.' },
      409,
    );
  console.error('Duplicate operation failed', error);
  return json(
    {
      error:
        'Duplicate review is unavailable. If a merge was submitted, refresh the records and review history before any new attempt.',
    },
    502,
  );
}
async function contextFor(treeId: string) {
  const access = await resolveTreeAccess(treeId);
  return {
    access,
    operations: new GenealogyOperations(new SyncTokenGrampsBroker(async () => access.syncToken)),
  };
}
export async function GET(_request: Request, context: Context) {
  try {
    const { access, operations } = await contextFor((await context.params).treeId);
    return json(await duplicateCandidates(operations, access));
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    if (
      request.headers.get('origin') !== new URL(process.env.APP_URL!).origin ||
      !request.headers.get('content-type')?.toLowerCase().startsWith('application/json')
    )
      return json({ error: 'Review and submit merges from this application.' }, 403);
    const body = await request.json().catch(() => null);
    const { access, operations } = await contextFor((await context.params).treeId);
    if (
      body?.action === 'review' &&
      typeof body.primaryHandle === 'string' &&
      typeof body.duplicateHandle === 'string'
    )
      return json({
        review: await reviewPersonMerge(
          operations,
          access,
          body.primaryHandle,
          body.duplicateHandle,
        ),
      });
    if (
      body?.action === 'merge' &&
      body.confirmed === true &&
      typeof body.ticket === 'string' &&
      body.ticket.length <= 6000
    )
      return json(await submitPersonMerge(operations, access, body.ticket));
    return json(
      { error: 'Choose two records, review the comparison and confirm before merging.' },
      422,
    );
  } catch (error) {
    return failure(error);
  }
}
