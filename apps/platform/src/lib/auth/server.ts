import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { organization } from 'better-auth/plugins';
import { adminAc, memberAc, ownerAc } from 'better-auth/plugins/organization/access';
import { PostgresDialect } from 'kysely';
import { Pool } from 'pg';

import { requireSecret } from '@/lib/config/secrets';
import { getServerEnvironment } from '@/lib/config/env';
import { getRegistrationState } from './registration';
import {
  sendPasswordResetEmail,
  sendTreeInvitationEmail,
  sendVerificationEmail,
} from '@/lib/email/sender';

const environment = getServerEnvironment();

export const authPool = new Pool({
  connectionString: environment.databaseUrl,
});

export const auth = betterAuth({
  baseURL: environment.appUrl,
  secret: requireSecret('BETTER_AUTH_SECRET'),
  database: new PostgresDialect({ pool: authPool }),
  databaseHooks: {
    user: {
      create: {
        before: async () => {
          const state = await getRegistrationState();
          if (state === 'closed')
            throw new APIError('FORBIDDEN', {
              code: 'REGISTRATION_CLOSED',
              message:
                'New account registration is currently closed. Existing members can sign in.',
            });
          if (state === 'unavailable')
            throw new APIError('SERVICE_UNAVAILABLE', {
              code: 'REGISTRATION_UNAVAILABLE',
              message: 'Registration is temporarily unavailable. Please try again shortly.',
            });
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => sendPasswordResetEmail(user.email, url),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => sendVerificationEmail(user.email, url),
  },
  plugins: [
    organization({
      requireEmailVerificationOnInvitation: true,
      roles: {
        owner: ownerAc,
        admin: adminAc,
        member: memberAc,
        viewer: memberAc,
        editor: memberAc,
        contributor: memberAc,
      },
      allowUserToCreateOrganization: true,
      sendInvitationEmail: async ({ email, organization, invitation }) => {
        try {
          await sendTreeInvitationEmail(
            email,
            organization.name,
            `${environment.appUrl}/invite/${invitation.id}`,
          );
        } catch (error) {
          // The invitation itself remains valid; operators can resend after resolving delivery.
          console.error('Tree invitation email delivery failed', error);
        }
      },
    }),
  ],
});
