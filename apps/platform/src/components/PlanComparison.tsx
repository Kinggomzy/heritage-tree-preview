'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icons';

export type PublicPlan = {
  id: string | number;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  currency?: string | null;
  treeLimit: number;
  collaboratorLimit: number;
  storageMb?: number | null;
  trialDays?: number | null;
  recommended?: boolean | null;
  features?: Array<{ feature?: string | null }> | null;
};

function money(value: number, currency?: string | null) {
  const code = currency?.trim() || 'INR';
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${code} ${value.toLocaleString('en-IN')}`;
  }
}

function formatStorage(mb: number) {
  return mb >= 1024 ? `${Math.round((mb / 1024) * 10) / 10} GB` : `${mb} MB`;
}

export function PlanComparison({ plans }: { plans: PublicPlan[] }) {
  const [period, setPeriod] = useState<'monthly' | 'annual'>('monthly');
  if (!plans.length)
    return (
      <section className="archive-empty" data-glow>
        <Icon name="card" size={40} />
        <h2>Plans are on the way</h2>
        <Link className="ghost-button" href="/contact">
          Talk to us <Icon name="arrow" size={18} />
        </Link>
      </section>
    );
  return (
    <>
      <div className="plans-period" role="group" aria-label="Compare billing periods">
        <button
          type="button"
          aria-pressed={period === 'monthly'}
          onClick={() => setPeriod('monthly')}
        >
          Monthly
        </button>
        <button
          type="button"
          aria-pressed={period === 'annual'}
          onClick={() => setPeriod('annual')}
        >
          Annual
        </button>
      </div>
      <p className="sr-only" role="status">
        {period === 'annual'
          ? 'Annual prices show the full amount for one year.'
          : 'Monthly prices show the amount for one month.'}
      </p>
      <div className="plans-grid">
        {plans.map((plan) => (
          <article
            className={`glow-card plan-card${plan.recommended ? ' plan-card--recommended' : ''}`}
            key={plan.id}
            aria-labelledby={`plan-${plan.id}`}
            data-glow
          >
            {plan.recommended && (
              <div className="plan-card__tag">
                <Icon name="spark" size={14} /> Recommended
              </div>
            )}
            <h2 id={`plan-${plan.id}`}>{plan.name}</h2>
            <p className="plan-card__price">
              {money(period === 'monthly' ? plan.monthlyPrice : plan.annualPrice, plan.currency)}
              <span> / {period === 'monthly' ? 'month' : 'year'}</span>
            </p>
            <ul className="plan-card__stats">
              <li title="Family trees">
                <Icon name="tree" size={22} />
                <b>{plan.treeLimit}</b>
                <small>{plan.treeLimit === 1 ? 'tree' : 'trees'}</small>
              </li>
              <li title="Collaborators">
                <Icon name="users" size={22} />
                <b>{plan.collaboratorLimit}</b>
                <small>{plan.collaboratorLimit === 1 ? 'person' : 'people'}</small>
              </li>
              {plan.storageMb != null && (
                <li title="Media storage">
                  <Icon name="drive" size={22} />
                  <b>{formatStorage(plan.storageMb)}</b>
                  <small>storage</small>
                </li>
              )}
              {(plan.trialDays ?? 0) > 0 && (
                <li title="Free trial">
                  <Icon name="clock" size={22} />
                  <b>{plan.trialDays}d</b>
                  <small>free trial</small>
                </li>
              )}
            </ul>
            {plan.features?.some((item) => item.feature?.trim()) && (
              <ul className="plan-card__features">
                {plan.features
                  .filter((item) => item.feature?.trim())
                  .map((item, index) => (
                    <li key={index}>
                      <Icon name="check" size={16} />
                      {item.feature}
                    </li>
                  ))}
              </ul>
            )}
            <Link
              className={plan.recommended ? 'glow-button' : 'ghost-button'}
              href="/register"
              aria-label={`Start your tree on the ${plan.name} plan`}
            >
              Start your tree <Icon name="arrow" size={18} />
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}
