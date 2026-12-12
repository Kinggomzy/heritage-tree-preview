import config from '../../../../payload.config';
import { getPayload } from 'payload';
import { NextResponse } from 'next/server';

export async function GET() {
  const payload = await getPayload({ config });
  const plans = await payload.find({
    collection: 'plans',
    where: { active: { equals: true } },
    sort: ['displayOrder', 'monthlyPrice'],
    limit: 50,
  });
  return NextResponse.json({
    plans: plans.docs.map((plan) => ({
      id: plan.id,
      name: plan.name,
      treeLimit: plan.treeLimit,
      collaboratorLimit: plan.collaboratorLimit,
      storageMb: plan.storageMb,
    })),
  });
}
