import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const NotificationPreferences: CollectionConfig = {
  slug: 'notification-preferences',
  admin: {
    useAsTitle: 'userId',
    defaultColumns: ['userId', 'productUpdates', 'subscriptionUpdates', 'updatedAt'],
  },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  fields: [
    { name: 'userId', type: 'text', required: true, unique: true, index: true },
    { name: 'productUpdates', type: 'checkbox', defaultValue: true },
    { name: 'subscriptionUpdates', type: 'checkbox', defaultValue: true },
    { name: 'importCompletion', type: 'checkbox', defaultValue: true },
    { name: 'shradhReminders', type: 'checkbox', defaultValue: true },
    { name: 'whatsappNumber', type: 'text' },
  ],
};
