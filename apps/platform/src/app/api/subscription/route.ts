import config from '../../../../payload.config';
import { getPayload } from 'payload';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { assertActiveProductUser } from '@/lib/auth/tree-access';
import { resolveSubscriptionLimits } from '@/lib/subscriptions/entitlements';

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: 'Sign in to view your plan.' }, { status: 401 });
  try {
    await assertActiveProductUser(session.user.id);
  } catch {
    return NextResponse.json({ error: 'This account is suspended.' }, { status: 403 });
  }
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'subscriptions',
    where: { productUserId: { equals: session.user.id } },
    depth: 1,
    sort: '-updatedAt',
    limit: 1,
    overrideAccess: true,
  });
  const subscription = result.docs[0];
  const plan = subscription && typeof subscription.plan === 'object' ? subscription.plan : null;
  let limits;
  try {
    limits = await resolveSubscriptionLimits(payload, session.user.id);
  } catch {
    return NextResponse.json(
      { error: 'Plans are being configured. Please contact support.' },
      { status: 503 },
    );
  }
  const owned = await payload.count({
    collection: 'family-trees',
    where: { ownerUserId: { equals: session.user.id } },
    overrideAccess: true,
  });
  const [plans, requests] = await Promise.all([
    payload.find({
      collection: 'plans',
      where: { active: { equals: true } },
      sort: ['displayOrder', 'monthlyPrice'],
      limit: 50,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'subscription-requests',
      where: { userId: { equals: session.user.id } },
      sort: '-createdAt',
      limit: 5,
      depth: 1,
      overrideAccess: true,
    }),
  ]);
  return NextResponse.json(
    {
      subscription: subscription
        ? {
            planName: plan?.name ?? 'Assigned plan',
            status: subscription.adminOverrides?.status || subscription.status,
            billingPeriod: subscription.billingPeriod,
          }
        : null,
      limits,
      ownedTrees: owned.totalDocs,
      plans: plans.docs.map((item) => ({ id: String(item.id), name: item.name })),
      requests: requests.docs.map((item) => ({
        id: String(item.id),
        action: item.action,
        status: item.status,
        createdAt: item.createdAt,
        planName: typeof item.requestedPlan === 'object' ? item.requestedPlan?.name : null,
        billingPeriod: item.billingPeriod,
      })),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return NextResponse.json(
      { error: 'This request must come from your workspace.' },
      { status: 403 },
    );
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session)
    return NextResponse.json({ error: 'Sign in to manage your plan.' }, { status: 401 });
  try {
    await assertActiveProductUser(session.user.id);
  } catch {
    return NextResponse.json({ error: 'This account is suspended.' }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || !['change-plan', 'cancel'].includes(body.action) || body.acknowledged !== true)
    return NextResponse.json(
      { error: 'Choose a request and confirm that it requires manual review.' },
      { status: 422 },
    );
  if (
    body.action === 'change-plan' &&
    (typeof body.planId !== 'string' ||
      !/^[1-9]\d{0,9}$/.test(body.planId) ||
      Number(body.planId) > 2147483647 ||
      !['monthly', 'annual'].includes(body.billingPeriod))
  )
    return NextResponse.json({ error: 'Choose a plan and billing period.' }, { status: 422 });
  const payload = await getPayload({ config });
  if (body.action === 'change-plan') {
    const plan = await payload.find({
      collection: 'plans',
      where: { and: [{ id: { equals: body.planId } }, { active: { equals: true } }] },
      limit: 1,
      overrideAccess: true,
    });
    if (!plan.docs.length)
      return NextResponse.json(
        { error: 'That plan is no longer available. Refresh and choose another.' },
        { status: 422 },
      );
  } else {
    const subscriptions = await payload.find({
      collection: 'subscriptions',
      where: { productUserId: { equals: session.user.id } },
      sort: '-updatedAt',
      limit: 1,
      overrideAccess: true,
    });
    const current = subscriptions.docs[0];
    if (
      !current ||
      !['active', 'trialing'].includes(current.adminOverrides?.status || current.status || '')
    )
      return NextResponse.json(
        { error: 'There is no active subscription available to cancel.' },
        { status: 409 },
      );
  }
  const pending = await payload.count({
    collection: 'subscription-requests',
    where: { pendingUserId: { equals: session.user.id } },
    overrideAccess: true,
  });
  if (pending.totalDocs)
    return NextResponse.json(
      { error: 'You already have a request awaiting review.' },
      { status: 409 },
    );
  try {
    await payload.create({
      collection: 'subscription-requests',
      data: {
        userId: session.user.id,
        action: body.action,
        requestedPlan: body.action === 'change-plan' ? Number(body.planId) : undefined,
        billingPeriod: body.action === 'change-plan' ? body.billingPeriod : undefined,
        status: 'pending',
      },
      overrideAccess: true,
    });
  } catch (error) {
    console.error('Subscription request could not be saved', error);
    const duplicate = await payload.count({
      collection: 'subscription-requests',
      where: { pendingUserId: { equals: session.user.id } },
      overrideAccess: true,
    });
    return NextResponse.json(
      {
        error: duplicate.totalDocs
          ? 'You already have a request awaiting review.'
          : 'Your request could not be saved. Please try again.',
      },
      { status: duplicate.totalDocs ? 409 : 503 },
    );
  }
  return NextResponse.json(
    { message: 'Request saved for manual review. Your current subscription has not changed.' },
    { status: 201 },
  );
}
