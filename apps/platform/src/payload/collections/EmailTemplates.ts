import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const EmailTemplates: CollectionConfig = {
  slug: 'email-templates',
  admin: { useAsTitle: 'key', defaultColumns: ['key', 'subject', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: superadminOnly,
    update: superadminOnly,
  },
  fields: [
    { name: 'key', type: 'text', required: true, unique: true, index: true },
    { name: 'subject', type: 'text', required: true },
    { name: 'html', type: 'code', required: true, admin: { language: 'html' } },
    { name: 'text', type: 'textarea' },
    { name: 'description', type: 'textarea' },
  ],
};
