import config from '../../../../payload.config';
import { getPayload } from 'payload';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth/server';
import { sealTreeCredential } from '@/lib/gramps/credentials';
import { provisionTree } from '@/lib/gramps/provisioning';
import { canCreateTree } from '@/lib/subscriptions/limits';
import { resolveSubscriptionLimits } from '@/lib/subscriptions/entitlements';
import { recordProductActivity } from '@/lib/activity/record';
import { assertActiveProductUser } from '@/lib/auth/tree-access';
import { withAdvisoryLock } from '@/lib/auth/advisory-lock';

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export async function GET() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return NextResponse.json({ error: 'Sign in to view your trees.' }, { status: 401 });
  try {
    await assertActiveProductUser(session.user.id);
  } catch {
    return NextResponse.json({ error: 'This account is suspended.' }, { status: 403 });
  }

  const organizations = await auth.api.listOrganizations({ headers: requestHeaders });
  if (!organizations.length) return NextResponse.json({ trees: [] });

  const payload = await getPayload({ config });
  const records = await payload.find({
    collection: 'family-trees',
    where: { organizationId: { in: organizations.map((organization) => organization.id) } },
    limit: organizations.length,
    overrideAccess: true,
  });
  const organizationsById = new Map(
    organizations.map((organization) => [organization.id, organization]),
  );
  return NextResponse.json({
    trees: records.docs.map((tree) => ({
      id: tree.id,
      name: tree.name,
      status: tree.status,
      organizationId: tree.organizationId,
      organizationName: organizationsById.get(tree.organizationId)?.name ?? tree.name,
      isOwner: tree.ownerUserId === session.user.id,
    })),
  });
}

export async function POST(request: Request) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return NextResponse.json({ error: 'Sign in to create a tree.' }, { status: 401 });
  try {
    await assertActiveProductUser(session.user.id);
  } catch {
    return NextResponse.json({ error: 'This account is suspended.' }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100 || !/[\p{L}\p{N}]/u.test(name))
    return NextResponse.json(
      { error: 'Enter a tree name of up to 100 characters, including a letter or number.' },
      { status: 422 },
    );

  try {
    return await withAdvisoryLock(`tree-allowance:${session.user.id}`, 'TREE_ALLOWANCE_BUSY', () =>
      createTree(session.user.id, name, requestHeaders),
    );
  } catch (error) {
    if (error instanceof Error && error.message === 'TREE_ALLOWANCE_BUSY')
      return NextResponse.json(
        {
          error:
            'Another tree creation or ownership transfer is finishing. Check My trees, then try again.',
        },
        { status: 409 },
      );
    console.error('Tree creation could not be started', error);
    return NextResponse.json(
      { error: 'Tree creation is temporarily unavailable.' },
      { status: 503 },
    );
  }
}

async function createTree(userId: string, name: string, requestHeaders: Headers) {
  await assertActiveProductUser(userId);
  const baseSlug = slugify(name) || 'tree';
  const payload = await getPayload({ config });
  let limits;
  try {
    limits = await resolveSubscriptionLimits(payload, userId);
  } catch (error) {
    if (error instanceof Error && error.message === 'SUBSCRIPTION_PLAN_UNAVAILABLE')
      return NextResponse.json(
        { error: 'Tree creation is unavailable until a plan is configured.' },
        { status: 503 },
      );
    throw error;
  }
  const existingTrees = await payload.count({
    collection: 'family-trees',
    where: { ownerUserId: { equals: userId } },
    overrideAccess: true,
  });
  if (!canCreateTree(limits, existingTrees.totalDocs)) {
    return NextResponse.json(
      { error: `Your plan allows ${limits.treeLimit} tree(s).` },
      { status: 403 },
    );
  }

  const suffix = crypto.randomUUID().slice(0, 8);
  const slug = `${baseSlug}-${suffix}`;

  try {
    const organization = await auth.api.createOrganization({
      headers: requestHeaders,
      body: { name, slug },
    });
    const provisioned = await provisionTree({
      name,
      ownerUserId: userId,
      organizationId: organization.id,
    });
    const tree = await payload.create({
      collection: 'family-trees',
      data: {
        name,
        slug,
        grampsTreeId: provisioned.grampsTreeId,
        grampsSyncToken: sealTreeCredential(provisioned.grampsSyncToken),
        grampsServiceCredentials: sealTreeCredential(
          JSON.stringify(provisioned.grampsServiceCredentials),
        ),
        organizationId: organization.id,
        ownerUserId: userId,
        status: 'active',
      },
      overrideAccess: true,
    });
    recordProductActivity({
      action: 'tree.created',
      targetType: 'family-tree',
      targetId: String(tree.id),
      actorUserId: userId,
      treeId: String(tree.id),
      metadata: { organizationId: organization.id },
    });

    return NextResponse.json({
      id: tree.id,
      name: tree.name,
      organizationId: organization.id,
      grampsTreeId: provisioned.grampsTreeId,
    });
  } catch (error) {
    console.error('Tree provisioning failed', error);
    return NextResponse.json(
      { error: 'We could not provision this tree. Please try again.' },
      { status: 500 },
    );
  }
}
