'use client';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { validateContact, type ContactErrors, type ContactValues } from '@/lib/contact/validation';

export function ContactForm() {
  const ref = useRef<HTMLFormElement>(null);
  const about = useSearchParams().get('about')?.slice(0, 150) ?? '';
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  function focusError(next: ContactErrors) {
    const first = Object.keys(next)[0];
    if (first) (ref.current?.elements.namedItem(first) as HTMLElement | null)?.focus();
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      ['name', 'email', 'subject', 'message'].map((key) => [
        key,
        String(data.get(key) ?? '').trim(),
      ]),
    ) as ContactValues;
    const next = validateContact(values);
    setErrors(next);
    if (Object.keys(next).length) {
      focusError(next);
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, website: data.get('website') }),
      });
      const result = (await response.json()) as { error?: string; errors?: ContactErrors };
      if (!response.ok) {
        if (result.errors) {
          setErrors(result.errors);
          focusError(result.errors);
        }
        throw new Error(result.error ?? 'Unable to send your message.');
      }
      setSent(true);
      setStatus('Your enquiry has been saved. Our team can now review it.');
    } catch (reason) {
      setStatus(
        reason instanceof Error ? reason.message : 'Your message could not be sent. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="archive-contact-panel" aria-labelledby="contact-form-heading">
      <div>
        <h2 id="contact-form-heading">Send an enquiry</h2>
        <p>
          Ask about your account, family workspace, or getting started. Please leave passwords and
          sensitive family details out of your message.
        </p>
      </div>
      <div>
        {sent ? (
          <div className="archive-empty" data-glow>
            <span aria-hidden="true">✓</span>
            <h3>Message received</h3>
            <p role="status">{status}</p>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setStatus('');
              }}
            >
              Write another enquiry
            </button>
          </div>
        ) : (
          <form ref={ref} noValidate onSubmit={submit}>
            {(['name', 'email', 'subject', 'message'] as const).map((field) => (
              <div className="auth-field" key={field}>
                <label htmlFor={`contact-${field}`}>
                  {
                    {
                      name: 'Your name',
                      email: 'Email address',
                      subject: 'Subject',
                      message: 'How can we help?',
                    }[field]
                  }
                </label>
                {field === 'message' ? (
                  <textarea
                    className="resize-none"
                    id={`contact-${field}`}
                    name={field}
                    rows={7}
                    maxLength={5000}
                    required
                    aria-invalid={Boolean(errors[field])}
                    aria-describedby={errors[field] ? `contact-${field}-error` : undefined}
                  />
                ) : (
                  <input
                    id={`contact-${field}`}
                    name={field}
                    defaultValue={field === 'subject' ? about : undefined}
                    type={field === 'email' ? 'email' : 'text'}
                    autoComplete={field === 'name' ? 'name' : field === 'email' ? 'email' : 'off'}
                    maxLength={field === 'name' ? 120 : field === 'email' ? 254 : 180}
                    required
                    aria-invalid={Boolean(errors[field])}
                    aria-describedby={errors[field] ? `contact-${field}-error` : undefined}
                  />
                )}
                {errors[field] && (
                  <p className="archive-field-error" id={`contact-${field}-error`}>
                    {errors[field]}
                  </p>
                )}
              </div>
            ))}
            <div hidden aria-hidden="true">
              <label htmlFor="contact-website">Website</label>
              <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <button type="submit" disabled={busy}>
              {busy ? 'Sending enquiry…' : 'Send enquiry'}
            </button>
            <p className="archive-form-status" role="status" aria-live="polite">
              {status}
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
