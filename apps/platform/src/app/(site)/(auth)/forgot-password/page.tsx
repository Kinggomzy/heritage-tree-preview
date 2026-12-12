'use client';

import { useAuthSubmission } from '@/components/useAuthSubmission';
import { authClient } from '@/lib/auth/client';
import Link from 'next/link';
import { AuthCard } from '@/components/AuthCard';

export default function ForgotPasswordPage() {
  const { message, isSubmitting, failed, submit } = useAuthSubmission();
  return (
    <AuthCard
      title="Reset your password"
      lede="Enter the email address associated with your account and we’ll send a reset link."
    >
      <form
        className="auth-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(e) =>
          submit(
            e,
            (form) =>
              authClient.requestPasswordReset({
                email: String(form.get('email')),
                redirectTo: `${window.location.origin}/reset-password`,
              }),
            'If the account exists, a reset link has been sent.',
          )
        }
      >
        <div className="auth-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <button disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Sending reset link…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-card__links">
        <Link href="/sign-in">Back to sign in</Link>
      </p>
      {message && (
        <p className="auth-card__status" role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
    </AuthCard>
  );
}
