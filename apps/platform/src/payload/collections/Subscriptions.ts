import type { CollectionConfig } from 'payload';
import { superadminOnly } from '../access';
export const Subscriptions: CollectionConfig = {
  slug: 'subscriptions',
  admin: {
    useAsTitle: 'productUserId',
    defaultColumns: ['productUserId', 'plan', 'status', 'billingPeriod'],
  },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  fields: [
    {
      name: 'productUserId',
      type: 'text',
      required: true,
      index: true,
      admin: { description: 'Better Auth product user ID, separate from a CMS staff account.' },
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      admin: { description: 'Legacy CMS staff reference; never used for product entitlements.' },
    },
    { name: 'plan', type: 'relationship', relationTo: 'plans', required: true },
    { name: 'billingPeriod', type: 'select', options: ['monthly', 'annual'], required: true },
    {
      name: 'status',
      type: 'select',
      options: ['trialing', 'active', 'canceling', 'canceled'],
      defaultValue: 'active',
    },
    { name: 'provider', type: 'text' },
    { name: 'providerSubscriptionId', type: 'text' },
    {
      name: 'adminOverrides',
      type: 'group',
      fields: [
        {
          name: 'status',
          type: 'select',
          options: ['trialing', 'active', 'canceling', 'canceled'],
        },
        { name: 'treeLimit', type: 'number', min: 0 },
        { name: 'collaboratorLimit', type: 'number', min: 0 },
        { name: 'mediaBytesLimit', type: 'number', min: 0 },
        { name: 'reason', type: 'textarea' },
      ],
    },
  ],
};
