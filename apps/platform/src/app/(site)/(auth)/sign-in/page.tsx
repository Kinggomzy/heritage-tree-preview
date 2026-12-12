'use client';

import { useRouter } from 'next/navigation';
import { useAuthSubmission } from '@/components/useAuthSubmission';
import { authClient } from '@/lib/auth/client';
import Link from 'next/link';
import { AuthCard } from '@/components/AuthCard';
import { PasswordField } from '@/components/PasswordField';
import { useAuthReturnPath } from '@/components/useAuthReturnPath';

export default function SignInPage() {
  const router = useRouter();
  const returnPath = useAuthReturnPath();
  const { message, isSubmitting, failed, submit } = useAuthSubmission();
  return (
    <AuthCard title="Welcome back" lede="Sign in to open the family workspaces you can access.">
      <form
        className="auth-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(e) =>
          submit(
            e,
            (form) =>
              authClient.signIn.email({
                email: String(form.get('email')),
                password: String(form.get('password')),
                callbackURL: returnPath,
              }),
            'Signed in. Opening your workspaces…',
            () => {
              router.replace(returnPath);
              router.refresh();
            },
          )
        }
      >
        <div className="auth-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <PasswordField id="password" label="Password" autoComplete="current-password" />
        <button disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth-card__links">
        <Link href="/forgot-password">Forgot password?</Link> <span aria-hidden="true">·</span>{' '}
        <Link href={`/verify-email?next=${encodeURIComponent(returnPath)}`}>Verify email</Link>{' '}
        <span aria-hidden="true">·</span>{' '}
        <Link
          href={
            returnPath === '/app' ? '/register' : `/register?next=${encodeURIComponent(returnPath)}`
          }
        >
          Create an account
        </Link>
      </p>
      {message && (
        <p className="auth-card__status" role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
    </AuthCard>
  );
}
