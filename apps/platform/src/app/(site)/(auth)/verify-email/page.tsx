'use client';
import Link from 'next/link';
import { authClient } from '@/lib/auth/client';
import { AuthCard } from '@/components/AuthCard';
import { useAuthSubmission } from '@/components/useAuthSubmission';
import { useAuthReturnPath } from '@/components/useAuthReturnPath';
export default function VerifyEmailPage() {
  const { message, failed, isSubmitting, submit } = useAuthSubmission();
  const destination = useAuthReturnPath();
  return (
    <AuthCard
      title="Verify your email"
      lede="Open the verification link in your email before signing in. You can request a new link below."
    >
      <form
        className="auth-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(event) =>
          void submit(
            event,
            (form) =>
              authClient.sendVerificationEmail({
                email: String(form.get('email') || '').trim(),
                callbackURL: destination,
              }),
            'If an unverified account matches this address, a verification email has been requested. Check your inbox and spam folder.',
          )
        }
      >
        <label htmlFor="verification-email">Email address</label>
        <input
          id="verification-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={isSubmitting}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Requesting email…' : 'Send verification email'}
        </button>
      </form>
      {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
      <p>
        <Link href={`/sign-in?next=${encodeURIComponent(destination)}`}>Return to sign in</Link>
      </p>
    </AuthCard>
  );
}
