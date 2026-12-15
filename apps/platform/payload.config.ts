import { requireSecret } from './src/lib/config/secrets';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { buildConfig } from 'payload';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { resolve } from 'node:path';

import { AdminActivities } from './src/payload/collections/AdminActivities';
import { BlogPosts } from './src/payload/collections/BlogPosts';
import { EmailTemplates } from './src/payload/collections/EmailTemplates';
import { FeatureFlags } from './src/payload/collections/FeatureFlags';
import { Faqs } from './src/payload/collections/Faqs';
import { LegalDocuments } from './src/payload/collections/LegalDocuments';
import { Media } from './src/payload/collections/Media';
import { Pages } from './src/payload/collections/Pages';
import { Plans } from './src/payload/collections/Plans';
import { Subscriptions } from './src/payload/collections/Subscriptions';
import { SubscriptionRequests } from './src/payload/collections/SubscriptionRequests';
import { FamilyTrees } from './src/payload/collections/FamilyTrees';
import { Users } from './src/payload/collections/Users';
import { NotificationPreferences } from './src/payload/collections/NotificationPreferences';
import { ProductAccess } from './src/payload/collections/ProductAccess';
import { RevisionOperations } from './src/payload/collections/RevisionOperations';
import { MergeOperations } from './src/payload/collections/MergeOperations';
import { MediaUploads, PersonProfiles, PersonPublicity, PhotoLikes } from './src/payload/collections/Profiles';
import {
  MergeRequests,
  PhotoDetails,
  ReminderLog,
  ShradhRecords,
  ShradhSettings,
} from './src/payload/collections/Family';
import { productUserEndpoints } from './src/payload/product-users';
import {
  Contacts,
  Enquiries,
  Feedback,
  Leads,
  Subscribers,
  SupportRecords,
} from './src/payload/collections/Crm';
import { BrandSettings } from './src/payload/globals/BrandSettings';
import { Navigation } from './src/payload/globals/Navigation';
import { SiteSettings } from './src/payload/globals/SiteSettings';
import { crmExportEndpoint } from './src/payload/crm-export';
import { superadminOnly } from './src/payload/access';
import { importNotificationTask } from './src/lib/email/import-notifications';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is required to start Payload.');
}

export default buildConfig({
  secret: requireSecret('PAYLOAD_SECRET') ?? '',
  editor: lexicalEditor({}),
  db: postgresAdapter({
    pool: { connectionString },
    push: process.env.NODE_ENV !== 'production',
    migrationDir: resolve(process.cwd(), 'src/migrations'),
    // Better Auth owns these tables. Payload schema push/migrations must never
    // offer them as obsolete CMS tables or rename candidates.
    tablesFilter: [
      '!user',
      '!session',
      '!account',
      '!verification',
      '!organization',
      '!member',
      '!invitation',
    ],
  }),
  admin: {
    user: Users.slug,
    components: {
      beforeDashboard: [{ path: '@/payload/components/CrmDashboard' }],
      afterNavLinks: ['@/payload/components/ProductUsersView#ProductUsersNavLink'],
      views: {
        productUsers: {
          Component: '@/payload/components/ProductUsersView',
          path: '/product-users',
          exact: true,
        },
      },
    },
  },
  collections: [
    Users,
    Media,
    FeatureFlags,
    AdminActivities,
    Pages,
    Faqs,
    BlogPosts,
    LegalDocuments,
    EmailTemplates,
    Plans,
    Subscriptions,
    SubscriptionRequests,
    FamilyTrees,
    Leads,
    Contacts,
    Enquiries,
    SupportRecords,
    Feedback,
    Subscribers,
    NotificationPreferences,
    ProductAccess,
    RevisionOperations,
    MergeOperations,
    PersonProfiles,
    PersonPublicity,
    PhotoLikes,
    MediaUploads,
    ShradhRecords,
    ShradhSettings,
    ReminderLog,
    PhotoDetails,
    MergeRequests,
  ],
  globals: [BrandSettings, Navigation, SiteSettings],
  endpoints: [crmExportEndpoint, ...productUserEndpoints],
  jobs: {
    tasks: [importNotificationTask],
    autoRun: [{ cron: '* * * * *', queue: 'notifications', limit: 5, disableScheduling: true }],
    access: {
      queue: async ({ req }) => (await superadminOnly({ req })) === true,
      run: async ({ req }) => (await superadminOnly({ req })) === true,
      cancel: async ({ req }) => (await superadminOnly({ req })) === true,
    },
    deleteJobOnComplete: false,
    jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
      ...defaultJobsCollection,
      access: {
        create: superadminOnly,
        read: superadminOnly,
        update: superadminOnly,
        delete: superadminOnly,
      },
    }),
  },
});
