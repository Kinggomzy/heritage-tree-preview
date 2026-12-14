'use client';

import { useState } from 'react';

export function FeedbackForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <main className="workspace">
      <h1 className="workspace__title">
        Tell us what to <em>improve.</em>
      </h1>
      {sent ? (
        <section className="profile-card" role="status">
          <h2>Thank you</h2>
          <p>Your feedback has reached us.</p>
          <button type="button" className="archive-action" onClick={() => setSent(false)}>
            Send another
          </button>
        </section>
      ) : (
        <form
          className="profile-card feedback-form"
          onSubmit={async (event) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.currentTarget));
            setBusy(true);
            setError('');
            const response = await fetch('/api/feedback', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...values,
                page: new URLSearchParams(window.location.search).get('from') ?? '',
              }),
            }).catch(() => null);
            const body = await response?.json().catch(() => null);
            setBusy(false);
            if (response?.ok) setSent(true);
            else setError(body?.error ?? 'Your feedback could not be sent. Please try again.');
          }}
        >
          <label className="auth-field">
            What is it about?
            <select name="kind" defaultValue="idea">
              <option value="idea">A suggestion</option>
              <option value="problem">Something not working</option>
              <option value="praise">Something I like</option>
            </select>
          </label>
          <label className="auth-field">
            How is your experience so far?
            <select name="rating" defaultValue="">
              <option value="">Prefer not to say</option>
              <option value="5">5, very good</option>
              <option value="4">4, good</option>
              <option value="3">3, fair</option>
              <option value="2">2, poor</option>
              <option value="1">1, very poor</option>
            </select>
          </label>
          <label className="auth-field">
            Your message
            <textarea name="message" rows={8} required minLength={5} maxLength={4000} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="archive-action" disabled={busy}>
            Send feedback
          </button>
        </form>
      )}
    </main>
  );
}
