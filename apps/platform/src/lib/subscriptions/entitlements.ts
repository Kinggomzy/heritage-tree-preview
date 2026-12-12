import type { Payload } from 'payload';

import type { PlanLimits } from './limits';

type PlanRecord = PlanLimits & { id: string };
type SubscriptionRecord = {
  status?: string | null;
  plan?: PlanRecord | string | null;
  adminOverrides?: {
    status?: string | null;
    treeLimit?: number | null;
    collaboratorLimit?: number | null;
  } | null;
};

function positiveLimit(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** Resolves one authoritative limit set without exposing billing/provider details to routes. */
export async function resolveSubscriptionLimits(
  payload: Payload,
  userId: string,
): Promise<PlanLimits> {
  const subscriptions = await payload.find({
    collection: 'subscriptions',
    where: { productUserId: { equals: userId } },
    depth: 1,
    sort: '-updatedAt',
    limit: 1,
    overrideAccess: true,
  });
  const subscription = subscriptions.docs[0] as unknown as SubscriptionRecord | undefined;
  const subscribedPlan =
    typeof subscription?.plan === 'object' && subscription.plan ? subscription.plan : undefined;
  const effectiveStatus = subscription?.adminOverrides?.status || subscription?.status;
  if (
    subscribedPlan &&
    effectiveStatus &&
    ['trialing', 'active', 'canceling'].includes(effectiveStatus)
  ) {
    return {
      treeLimit: positiveLimit(subscription?.adminOverrides?.treeLimit, subscribedPlan.treeLimit),
      collaboratorLimit: positiveLimit(
        subscription?.adminOverrides?.collaboratorLimit,
        subscribedPlan.collaboratorLimit,
      ),
    };
  }

  const plans = await payload.find({
    collection: 'plans',
    where: { active: { equals: true } },
    sort: ['displayOrder', 'monthlyPrice'],
    limit: 1,
    overrideAccess: true,
  });
  const fallbackPlan = plans.docs[0] as unknown as PlanRecord | undefined;
  if (!fallbackPlan) throw new Error('SUBSCRIPTION_PLAN_UNAVAILABLE');
  return { treeLimit: fallbackPlan.treeLimit, collaboratorLimit: fallbackPlan.collaboratorLimit };
}
