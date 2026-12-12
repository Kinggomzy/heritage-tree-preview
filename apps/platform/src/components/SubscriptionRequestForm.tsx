'use client';
import Link from 'next/link';
import { useState } from 'react';

export function SubscriptionRequestForm({
  plans,
  canCancel,
  pending,
  onSaved,
}: {
  plans: Array<{ id: string; name: string }>;
  canCancel: boolean;
  pending: boolean;
  onSaved: () => void;
}) {
  const [action, setAction] = useState('change-plan');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <section className="archive-profile subscription-summary">
      <h2>Plan your next chapter</h2>
      <p>
        Request a plan change or cancellation for manual review. Submitting this form does not
        charge you or change your current access.
      </p>
      {pending ? (
        <p role="status">
          A request is awaiting review. <Link href="/contact">Contact support</Link> if you need to
          change it.
        </p>
      ) : (
        <form
          className="auth-form"
          noValidate
          aria-busy={busy}
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy || !event.currentTarget.reportValidity()) return;
            const form = new FormData(event.currentTarget);
            setBusy(true);
            setMessage('');
            setFailed(false);
            try {
              const response = await fetch('/api/subscription', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action,
                  planId: form.get('planId'),
                  billingPeriod: form.get('billingPeriod'),
                  acknowledged: form.get('acknowledged') === 'on',
                }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error || 'Your request could not be saved.');
              setMessage(result.message);
              onSaved();
            } catch (reason) {
              setFailed(true);
              setMessage(
                reason instanceof Error ? reason.message : 'Unable to connect. Please try again.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="auth-field">
            <label htmlFor="subscription-action">What would you like to request?</label>
            <select
              id="subscription-action"
              value={action}
              disabled={busy}
              onChange={(event) => {
                setAction(event.target.value);
                setMessage('');
              }}
            >
              <option value="change-plan">Change my plan</option>
              {canCancel && <option value="cancel">Cancel my subscription</option>}
            </select>
          </div>
          {action === 'change-plan' && (
            <>
              <div className="auth-field">
                <label htmlFor="subscription-plan">Requested plan</label>
                <select
                  id="subscription-plan"
                  name="planId"
                  required
                  disabled={busy}
                  defaultValue=""
                >
                  <option value="" disabled>
                    Choose a plan
                  </option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
                <Link href="/pricing">Compare plan prices and allowances</Link>
              </div>
              <div className="auth-field">
                <label htmlFor="subscription-period">Requested billing period</label>
                <select id="subscription-period" name="billingPeriod" disabled={busy}>
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </div>
            </>
          )}
          <label className="archive-checkbox">
            <input type="checkbox" name="acknowledged" required disabled={busy} />
            <span>
              I understand this is a request for review. My subscription will remain unchanged until
              it is processed.
            </span>
          </label>
          <button type="submit" disabled={busy || (action === 'change-plan' && !plans.length)}>
            {busy ? 'Saving request…' : 'Submit request for review'}
          </button>
        </form>
      )}
      {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
    </section>
  );
}
