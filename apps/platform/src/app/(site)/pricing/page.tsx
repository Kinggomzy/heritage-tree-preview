import config from '../../../../payload.config';
import { getPayload } from 'payload';
import { PlanComparison } from '@/components/PlanComparison';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'pages',
    where: { pageType: { equals: 'pricing' } },
    limit: 1,
  });
  const page = result.docs[0];
  return {
    title: page?.seo?.title || page?.heroHeading || 'Plans',
    description: page?.seo?.description || page?.heroBody || 'Choose a family-history plan.',
  };
}

export default async function PricingPage() {
  const payload = await getPayload({ config });
  const [{ docs }, content] = await Promise.all([
    payload.find({
      collection: 'plans',
      where: { active: { equals: true } },
      sort: ['displayOrder', 'monthlyPrice'],
      limit: 50,
    }),
    payload.find({ collection: 'pages', where: { pageType: { equals: 'pricing' } }, limit: 1 }),
  ]);
  const page = content.docs[0];
  return (
    <main className="workspace archive-workspace plans-page">
      <h1 className="workspace__title plans-page__title">
        {page?.heroHeading || 'Find your family’s space.'}
      </h1>
      <PlanComparison
        plans={docs.map((plan) => ({
          id: plan.id,
          name: plan.name,
          monthlyPrice: plan.monthlyPrice,
          annualPrice: plan.annualPrice,
          currency: plan.currency,
          treeLimit: plan.treeLimit,
          collaboratorLimit: plan.collaboratorLimit,
          storageMb: plan.storageMb,
          trialDays: plan.trialDays,
          recommended: plan.recommended,
          features: plan.features,
        }))}
      />
    </main>
  );
}
