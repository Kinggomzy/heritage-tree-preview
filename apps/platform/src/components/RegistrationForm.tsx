'use client';

import { useAuthSubmission } from '@/components/useAuthSubmission';
import { authClient } from '@/lib/auth/client';
import Link from 'next/link';
import { AuthCard } from '@/components/AuthCard';
import { PasswordField } from '@/components/PasswordField';
import { useAuthReturnPath } from '@/components/useAuthReturnPath';
import type { RegistrationState } from '@/lib/auth/registration';

export function RegistrationForm({ registrationState }: { registrationState: RegistrationState }) {
  const { message, isSubmitting, failed, submit } = useAuthSubmission();
  const returnPath = useAuthReturnPath();
  if (registrationState !== 'open')
    return (
      <AuthCard
        title={
          registrationState === 'closed' ? 'Registration is closed' : 'Registration is unavailable'
        }
        lede={
          registrationState === 'closed'
            ? 'New accounts are currently paused. Existing members can still sign in.'
            : 'We could not check account availability. Please try again shortly.'
        }
      >
        <p className="auth-card__links">
          <Link
            href={
              returnPath === '/app' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(returnPath)}`
            }
          >
            Sign in to an existing account
          </Link>
        </p>
        {registrationState === 'unavailable' && (
          <p className="auth-card__links">
            <a
              href={
                returnPath === '/app'
                  ? '/register'
                  : `/register?next=${encodeURIComponent(returnPath)}`
              }
            >
              Try again
            </a>
          </p>
        )}
      </AuthCard>
    );
  return (
    <AuthCard
      title="Create your account"
      lede="Start with an account, then create or join as many family trees as your plan allows."
    >
      <form
        className="auth-form"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(e) =>
          submit(
            e,
            (form) =>
              authClient.signUp.email({
                name: String(form.get('name')),
                email: String(form.get('email')),
                password: String(form.get('password')),
                callbackURL: returnPath,
              }),
            'Account created. Check your email to verify your account before signing in.',
          )
        }
      >
        <div className="auth-field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" required autoComplete="name" />
        </div>
        <div className="auth-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <PasswordField id="password" label="Password" minLength={12} autoComplete="new-password" />
        <p className="auth-card__hint">Use at least 12 characters.</p>
        <button disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-card__links">
        Already have an account?{' '}
        <Link
          href={
            returnPath === '/app' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(returnPath)}`
          }
        >
          Sign in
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
