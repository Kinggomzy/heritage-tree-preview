'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SubscriptionRequestForm } from '@/components/SubscriptionRequestForm';
import { Icon } from '@/components/icons';

type Summary = {
  subscription: { planName: string; status: string; billingPeriod: string } | null;
  limits: { treeLimit: number; collaboratorLimit: number };
  ownedTrees: number;
  plans: Array<{ id: string; name: string }>;
  requests: Array<{
    id: string;
    action: string;
    status: string;
    createdAt: string;
    planName?: string | null;
    billingPeriod?: string | null;
  }>;
};
const statuses: Record<string, string> = {
  active: 'Active',
  trialing: 'Trial',
  canceling: 'Cancellation scheduled',
  canceled: 'Canceled',
};

export default function SubscriptionPage() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/subscription', { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? 'Unable to load your plan.');
        setData(body);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load your plan.');
      });
    return () => controller.abort();
  }, [attempt]);
  return (
    <main className="workspace archive-workspace">
      <h1 className="workspace__title">
        Space to keep
        <br />
        <em>your history.</em>
      </h1>
      {error ? (
        <section className="archive-empty" data-glow>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('');
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      ) : !data ? (
        <p className="archive-profile-loading" role="status">
          Loading your plan…
        </p>
      ) : (
        <section className="archive-profile subscription-summary" aria-labelledby="current-plan">
          <h2 id="current-plan">{data.subscription?.planName ?? 'Default workspace allowance'}</h2>
          <p>
            {data.subscription
              ? `${statuses[data.subscription.status] ?? data.subscription.status} · ${data.subscription.billingPeriod === 'annual' ? 'Annual' : 'Monthly'} billing`
              : 'No subscription is assigned. Your account uses the default configured allowance.'}
          </p>
          <dl className="subscription-allowances">
            <div>
              <dt>Family trees</dt>
              <dd>
                {data.ownedTrees} <span>of {data.limits.treeLimit}</span>
              </dd>
            </div>
            <div>
              <dt>Collaborator limit</dt>
              <dd>{data.limits.collaboratorLimit}</dd>
            </div>
          </dl>
          <div className="archive-inline-actions">
            <Link className="archive-action" href="/pricing">
              Compare plans <Icon name="arrow" size={16} />
            </Link>
            <Link className="archive-action archive-action--outline" href="/contact">
              Ask about your membership
            </Link>
          </div>
          <p className="subscription-summary__note">
            Use the request form below for a plan change or cancellation. Changes require manual
            review; this page does not take payment or change your subscription immediately.
          </p>
        </section>
      )}
      {data && (
        <>
          <SubscriptionRequestForm
            plans={data.plans}
            pending={data.requests.some((request) => request.status === 'pending')}
            canCancel={Boolean(
              data.subscription && ['active', 'trialing'].includes(data.subscription.status),
            )}
            onSaved={() => setAttempt((value) => value + 1)}
          />
          {data.requests.length > 0 && (
            <section className="archive-profile subscription-summary">
              <h2>Recent requests</h2>
              <ul className="subscription-request-list">
                {data.requests.map((request) => (
                  <li key={request.id}>
                    <strong>
                      {request.action === 'cancel'
                        ? 'Cancellation'
                        : `Plan change${request.planName ? ` · ${request.planName}` : ''}`}
                    </strong>
                    <span>
                      {request.status === 'pending'
                        ? 'Awaiting review'
                        : request.status === 'processed'
                          ? 'Processed'
                          : 'Declined'}{' '}
                      ·{' '}
                      {new Intl.DateTimeFormat('en-IN', {
                        dateStyle: 'medium',
                        timeZone: 'Asia/Kolkata',
                      }).format(new Date(request.createdAt))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
