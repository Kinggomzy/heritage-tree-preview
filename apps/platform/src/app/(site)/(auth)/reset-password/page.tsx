'use client';

import { useAuthSubmission } from '@/components/useAuthSubmission';
import { authClient } from '@/lib/auth/client';
import Link from 'next/link';
import { AuthCard } from '@/components/AuthCard';
import { PasswordField } from '@/components/PasswordField';

export default function ResetPasswordPage() {
  const { message, isSubmitting, failed, submit } = useAuthSubmission();
  return (
    <AuthCard title="Choose a new password" lede="Use a new password with at least 12 characters.">
      <form
        className="auth-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(e) =>
          submit(
            e,
            (form) =>
              authClient.resetPassword({
                newPassword: String(form.get('password')),
                token: new URLSearchParams(window.location.search).get('token') ?? '',
              }),
            'Password reset. You can now sign in.',
          )
        }
      >
        <PasswordField
          id="password"
          label="New password"
          minLength={12}
          autoComplete="new-password"
        />
        <button disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Resetting password…' : 'Reset password'}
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
