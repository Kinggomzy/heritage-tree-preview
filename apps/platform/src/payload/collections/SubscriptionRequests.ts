import type { CollectionConfig } from 'payload';
import { superadminOnly } from '../access';

export const SubscriptionRequests: CollectionConfig = {
  slug: 'subscription-requests',
  admin: {
    useAsTitle: 'userId',
    defaultColumns: ['userId', 'action', 'requestedPlan', 'status', 'createdAt'],
  },
  access: {
    create: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
    delete: superadminOnly,
  },
  hooks: {
    beforeValidate: [
      ({ data, originalDoc }) => {
        if (!data) return data;
        const status = data.status ?? originalDoc?.status ?? 'pending';
        return {
          ...data,
          pendingUserId: status === 'pending' ? (data.userId ?? originalDoc?.userId) : null,
        };
      },
    ],
  },
  fields: [
    { name: 'userId', type: 'text', required: true, index: true },
    { name: 'pendingUserId', type: 'text', unique: true, admin: { hidden: true } },
    { name: 'action', type: 'select', required: true, options: ['change-plan', 'cancel'] },
    { name: 'requestedPlan', type: 'relationship', relationTo: 'plans' },
    { name: 'billingPeriod', type: 'select', options: ['monthly', 'annual'] },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: ['pending', 'processed', 'declined'],
      admin: {
        description:
          'Processing is manual. Changing this status does not charge the user or update their subscription.',
      },
    },
    { name: 'internalNotes', type: 'textarea' },
  ],
};
