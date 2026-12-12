import type { CollectionConfig } from 'payload';

import { superadminOnly } from '../access';

export const Faqs: CollectionConfig = {
  slug: 'faqs',
  admin: { useAsTitle: 'question', defaultColumns: ['question', 'category', 'updatedAt'] },
  access: {
    create: superadminOnly,
    delete: superadminOnly,
    read: () => true,
    update: superadminOnly,
  },
  fields: [
    { name: 'question', type: 'text', required: true },
    { name: 'answer', type: 'richText', required: true },
    { name: 'category', type: 'text' },
    { name: 'order', type: 'number', defaultValue: 0 },
  ],
};
